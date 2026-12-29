import { expect, test, type Locator, type Page } from "@playwright/test";

const FICHA = "/producto/EJ-ZAP-001";
const corazon = (page: Page) =>
  page.locator("main").getByRole("button", { name: /^Guardar .* en favoritos$/ });

/** Toca un corazón y espera al servidor: se marca al instante, antes de que quede guardado. */
async function tocar(page: Page, cual: Locator) {
  const respuesta = page.waitForResponse((r) => r.request().method() === "POST");
  await cual.click();
  await (await respuesta).finished();
}

const conCookie = (page: Page, codigos: string[], baseURL: string) =>
  page
    .context()
    .addCookies([
      { name: "favoritos", value: encodeURIComponent(JSON.stringify(codigos)), url: baseURL },
    ]);

test.describe("favoritos", () => {
  test("se guarda en la ficha, se ve en la lista y se quita desde la tarjeta", async ({
    page,
    context,
  }) => {
    await page.goto(FICHA);
    const nombre = await page.getByRole("heading", { level: 1 }).innerText();
    await tocar(page, corazon(page).first());
    await expect(corazon(page).first()).toHaveAttribute("aria-pressed", "true");
    await expect
      .poll(async () => (await context.cookies()).find((c) => c.name === "favoritos")?.httpOnly)
      .toBe(true);
    await expect(page).toHaveURL(new RegExp(`${FICHA}$`));

    await page.goto("/favoritos");
    await expect(page.getByText("1 producto guardado")).toBeVisible();
    await expect(page.locator("main").getByRole("link", { name: nombre })).toBeVisible();
    await corazon(page).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText("Aún no guardas productos.")).toBeVisible();
  });

  test("tocar el corazón de una tarjeta no abre la ficha", async ({ page }) => {
    await page.goto("/productos");
    await tocar(page, corazon(page).nth(1));
    await expect(corazon(page).nth(1)).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(/\/productos$/);
    await expect(corazon(page).nth(0)).toHaveAttribute("aria-pressed", "false");
  });

  test("con la lista llena de productos retirados, el nuevo entra", async ({ page, baseURL }) => {
    await conCookie(
      page,
      Array.from({ length: 50 }, (_, i) => `P-${i}`),
      baseURL!,
    );
    await page.goto(FICHA);
    await tocar(page, corazon(page).first());
    await expect(corazon(page).first()).toHaveAttribute("aria-pressed", "true");
    await page.goto("/favoritos");
    await expect(page.getByText("1 producto guardado")).toBeVisible();
  });

  test("una lista alterada o con productos retirados no rompe la página", async ({
    page,
    baseURL,
  }) => {
    await conCookie(page, ["NO-EXISTE", "EJ-ZAP-001", "EJ-ZAP-001", ""], baseURL!);
    await page.goto("/favoritos");
    await expect(page.getByText("1 producto guardado")).toBeVisible();
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
  });
});

test.describe("favoritos sin JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("se guarda igual", async ({ page }) => {
    await page.goto(FICHA);
    await corazon(page).first().click();
    await expect(corazon(page).first()).toHaveAttribute("aria-pressed", "true");
    await page.goto("/favoritos");
    await expect(page.getByText("1 producto guardado")).toBeVisible();
  });
});
