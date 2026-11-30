import { expect, test } from "@playwright/test";

const FICHA = "/producto/EJ-ZAP-001";

test.describe("ficha de producto", () => {
  test("muestra el producto sin inventar precio ni marca real", async ({ page }) => {
    await page.goto(FICHA);
    await expect(page).toHaveTitle(/Zapatilla de running \| Aspire/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zapatilla de running");
    await expect(page.getByRole("main").getByText("Precio por confirmar").first()).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Ubicación" })).toContainText("Running");
  });

  test("elegir un color lo marca y cambia la foto", async ({ page }) => {
    await page.goto(FICHA);
    const colores = page.getByRole("group", { name: "Color" });
    // Los colores salen en orden alfabético: el primero (Azul) abre la ficha.
    await expect(colores.getByRole("link", { name: "Azul", exact: true })).toHaveAttribute(
      "aria-current",
      "true",
    );
    await colores.getByRole("link", { name: "Negro", exact: true }).click();
    await expect(page).toHaveURL(/color=Negro/);
    await expect(colores.getByRole("link", { name: "Negro", exact: true })).toHaveAttribute(
      "aria-current",
      "true",
    );
    await expect(page.getByText("Foto de producto · Negro")).toBeVisible();
  });

  test("sin talla pide elegir una; con talla muestra su disponibilidad", async ({ page }) => {
    await page.goto(`${FICHA}?color=Negro`);
    const estado = page.getByRole("status");
    await expect(estado).toContainText("Elige una talla");
    await page.getByRole("group", { name: "Talla" }).getByRole("link", { name: "42" }).click();
    await expect(estado).toHaveText("Últimas unidades");
    await expect(
      page.getByRole("group", { name: "Talla" }).getByRole("link", { name: "42" }),
    ).toHaveAttribute("aria-current", "true");
  });

  test("una talla agotada se ve y se anuncia agotada, pero no se puede elegir", async ({
    page,
  }) => {
    await page.goto(`${FICHA}?color=Negro`);
    const tallas = page.getByRole("group", { name: "Talla" });
    await expect(tallas.getByRole("link", { name: "38" })).toHaveCount(0);
    await expect(tallas.getByText("38 (agotada)")).toBeVisible();
  });

  test("una talla agotada pedida por la URL muestra «Agotado»", async ({ page }) => {
    await page.goto(`${FICHA}?color=Negro&talla=38`);
    await expect(page.getByRole("status")).toHaveText("Agotado");
  });

  test("parámetros inválidos no rompen la página ni se reflejan en el HTML", async ({
    page,
    request,
  }) => {
    const respuesta = await page.goto(`${FICHA}?color=%3Cscript%3Ealert(1)%3C/script%3E&talla=zzz`);
    expect(respuesta?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zapatilla de running");
    const html = await (
      await request.get(`${FICHA}?color=%3Cscript%3Ealert(1)%3C/script%3E`)
    ).text();
    // El texto puede viajar codificado en la URL del estado del router, pero nunca como HTML.
    expect(html).not.toContain("<script>alert");
    expect(html).not.toContain(">alert(1)<");
  });

  test("un código que no existe da 404", async ({ page }) => {
    const respuesta = await page.goto("/producto/NO-EXISTE");
    expect(respuesta?.status()).toBe(404);
  });

  test("una ruta con % mal formado es una solicitud inválida (400), no un 500", async ({
    request,
  }) => {
    for (const ruta of ["/producto/%E0%A4%A", "/producto/abc%ZZ", "/%FF"]) {
      expect((await request.get(ruta)).status()).toBe(400);
    }
  });

  test("el botón de WhatsApp es un marcador visible mientras no haya número", async ({ page }) => {
    await page.goto(FICHA);
    await expect(page.getByText(/WhatsApp \[número por definir\]/)).toBeVisible();
  });

  test("no hay desplazamiento horizontal", async ({ page }) => {
    await page.goto(FICHA);
    const desborda = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(desborda).toBe(false);
  });

  test("llega desde la portada al tocar una tarjeta", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /Zapatilla de running/ }).click();
    await expect(page).toHaveURL(/\/producto\/EJ-ZAP-001$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zapatilla de running");
  });
});
