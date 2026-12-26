import { expect, test, type Page } from "@playwright/test";

const FICHA = "/producto/EJ-ZAP-001?color=Negro&talla=40"; // disponible
const FICHA_AGOTADA = "/producto/EJ-ZAP-001?color=Negro&talla=38"; // agotada
const SKU = "EJ-ZAP-001-NEGRO-40";
const SKU_AGOTADO = "EJ-ZAP-001-NEGRO-38";

async function agregar(page: Page, ficha = FICHA) {
  await page.goto(ficha);
  await page.getByRole("button", { name: "Agregar al carrito" }).click();
  await expect(page).toHaveURL(/\/carrito$/);
}

test.describe("carrito", () => {
  test("agregar desde la ficha lo muestra en el carrito y persiste al recargar", async ({
    page,
  }) => {
    await agregar(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tu carrito");
    await expect(page.getByRole("link", { name: "Zapatilla de running" })).toBeVisible();
    await expect(page.getByText("Negro · Talla 40")).toBeVisible();
    await expect(page.getByText("Cantidad: 1")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Negro · Talla 40")).toBeVisible();
  });

  test("agregar lo mismo dos veces suma la cantidad en una sola línea", async ({ page }) => {
    await agregar(page);
    await agregar(page);
    await expect(page.getByText("Cantidad: 2")).toBeVisible();
    await expect(page.getByRole("link", { name: "Zapatilla de running" })).toHaveCount(1);
  });

  test("cambiar la cantidad y quitar la línea", async ({ page }) => {
    await agregar(page);
    await page.getByRole("button", { name: /Aumentar cantidad de Zapatilla de running/ }).click();
    await expect(page.getByText("Cantidad: 2")).toBeVisible();
    await page.getByRole("button", { name: /Disminuir cantidad de Zapatilla de running/ }).click();
    await expect(page.getByText("Cantidad: 1")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Disminuir cantidad de Zapatilla de running/ }),
    ).toBeDisabled();
    await page.getByRole("button", { name: /Quitar Zapatilla de running/ }).click();
    await expect(page.getByText("Tu carrito está vacío")).toBeVisible();
  });

  test("el aviso de precio y el total por confirmar no inventan importes", async ({ page }) => {
    await agregar(page);
    await expect(page.getByText("Total por confirmar")).toBeVisible();
    await expect(page.getByText(/confirmamos al pagar/)).toBeVisible();
    await expect(page.getByText(/S\/\s?\d/)).toHaveCount(0);
  });

  test("sin talla o con talla agotada no se puede agregar", async ({ page }) => {
    await page.goto("/producto/EJ-ZAP-001?color=Negro");
    await expect(page.getByRole("button", { name: "Agregar al carrito" })).toBeDisabled();
    await page.goto(FICHA_AGOTADA);
    await expect(page.getByRole("button", { name: "Agregar al carrito" })).toBeDisabled();
  });

  test("el contador de la cabecera refleja las unidades", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Carrito", exact: true })).toBeVisible();
    await agregar(page);
    await agregar(page);
    await expect(page.getByRole("link", { name: "Carrito, 2 productos" })).toBeVisible();
  });

  test("la cookie es HttpOnly y SameSite=Lax; ningún script puede leerla", async ({
    page,
    context,
  }) => {
    await agregar(page);
    const cookie = (await context.cookies()).find((c) => c.name === "carrito");
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe("Lax");
    expect(cookie?.path).toBe("/");
    expect(await page.evaluate(() => document.cookie)).not.toContain("carrito");
  });

  test("un SKU agotado en la cookie se muestra como no disponible y no suma", async ({
    page,
    context,
    baseURL,
  }) => {
    await context.addCookies([
      {
        name: "carrito",
        value: encodeURIComponent(JSON.stringify([[SKU_AGOTADO, 1]])),
        url: baseURL ?? "",
      },
    ]);
    await page.goto("/carrito");
    await expect(page.getByText("Ya no disponible", { exact: true })).toBeVisible();
    await expect(page.getByText("Total por confirmar")).toBeVisible();
  });

  test("una cookie manipulada o con SKU inexistentes se ignora sin romper la página", async ({
    page,
    context,
    baseURL,
  }) => {
    for (const valor of [
      "%7Bno%20es%20json",
      encodeURIComponent(JSON.stringify([["FANTASMA", 3], [SKU, -5], "x"])),
    ]) {
      await context.addCookies([{ name: "carrito", value: valor, url: baseURL ?? "" }]);
      const respuesta = await page.goto("/carrito");
      expect(respuesta?.status()).toBe(200);
      await expect(page.getByText("Tu carrito está vacío")).toBeVisible();
    }
  });

  test("la página del carrito no se deja indexar", async ({ page }) => {
    await page.goto("/carrito");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  test("no hay desplazamiento horizontal con líneas en el carrito", async ({ page }) => {
    await agregar(page);
    await agregar(page, "/producto/EJ-PEL-004?color=Blanco&talla=5");
    const desborda = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(desborda).toBe(false);
  });
});

test.describe("cupón en el carrito", () => {
  const aplicar = async (page: Page, codigo: string) => {
    await page.getByLabel("Código de cupón").fill(codigo);
    await page.getByRole("button", { name: "Aplicar" }).click();
  };

  test("sin poder revisar el cupón, avisa y no inventa montos", async ({ page }) => {
    await agregar(page);
    await aplicar(page, "verano10");
    await expect(page.getByRole("status")).toContainText("No pudimos revisar tu cupón");
    await expect(page.getByLabel("Código de cupón")).toHaveValue("VERANO10");
    await expect(page.getByText("Total por confirmar")).toBeVisible();
    await expect(page.getByText(/S\/\s?\d/)).toHaveCount(0);
  });

  test("un código con caracteres raros se rechaza sin guardarse", async ({ page }) => {
    await agregar(page);
    await aplicar(page, "<script>");
    await expect(page.getByRole("status")).toContainText("no es válido");
    await expect(page.getByRole("button", { name: "Quitar cupón" })).toHaveCount(0);
  });

  test("se puede quitar el cupón", async ({ page }) => {
    await agregar(page);
    await aplicar(page, "VERANO10");
    await page.getByRole("button", { name: "Quitar cupón" }).click();
    await expect(page.getByLabel("Código de cupón")).toHaveValue("");
    await expect(page.getByRole("button", { name: "Quitar cupón" })).toHaveCount(0);
  });
});

test.describe("envío en el carrito", () => {
  const elegir = async (page: Page, opcion: string) => {
    await page.getByLabel("¿Dónde lo recibes?").selectOption(opcion);
    await page.getByRole("button", { name: "Calcular" }).click();
  };

  test("guarda el destino elegido y no inventa el costo", async ({ page }) => {
    await agregar(page);
    await elegir(page, "150122");
    await expect(page.getByTestId("aviso-envio")).toContainText("envío");
    await page.reload();
    await expect(page.getByLabel("¿Dónde lo recibes?")).toHaveValue("150122");
    await expect(page.getByText("Total por confirmar")).toBeVisible();
    await expect(page.getByText(/S\/\s?\d/)).toHaveCount(0);
  });

  test("vaciar el carrito olvida el destino", async ({ page }) => {
    await agregar(page);
    await elegir(page, "recojo");
    await expect(page.getByLabel("¿Dónde lo recibes?")).toHaveValue("recojo");
    await page.getByRole("button", { name: /Quitar Zapatilla de running/ }).click();
    await expect(page.getByText("Tu carrito está vacío")).toBeVisible();
    await agregar(page);
    await expect(page.getByLabel("¿Dónde lo recibes?")).toHaveValue("");
  });
});

test.describe("carrito con un producto que ya no existe", () => {
  test.beforeEach(async ({ context, baseURL }) => {
    const valor = encodeURIComponent(
      JSON.stringify([
        ["NO-EXISTE-1", 2],
        [SKU, 1],
      ]),
    );
    await context.addCookies([{ name: "carrito", value: valor, url: baseURL! }]);
  });

  test("la cabecera cuenta solo lo que se ve y el carrito avisa", async ({ page }) => {
    await page.goto("/carrito");
    await expect(page.getByRole("link", { name: "Carrito, 1 producto" })).toBeVisible();
    await expect(page.getByText("2 productos de tu carrito ya no están a la venta")).toBeVisible();
    await expect(page.getByText("Negro · Talla 40")).toBeVisible();
  });
});
