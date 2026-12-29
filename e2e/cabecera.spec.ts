import { expect, test } from "@playwright/test";

// La cabecera con el menú completo (4 deportes, Mujer, Hombre y Ofertas) no debe ensanchar la
// página en ningún ancho: se vio desbordada a 1024 px. En celular, cuenta y favoritos van
// dentro del menú y la fila de arriba trae solo menú, logo y carrito.

const ANCHOS = [360, 390, 768, 1024, 1280, 1440];

test.describe("cabecera", () => {
  for (const ancho of ANCHOS) {
    test(`no desborda la página a ${ancho} px`, async ({ page }) => {
      await page.setViewportSize({ width: ancho, height: 800 });
      for (const ruta of ["/", "/productos"]) {
        await page.goto(ruta);
        const desborda = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(desborda, `${ruta} a ${ancho} px`).toBe(false);
      }
    });
  }

  test("en celular el carrito queda en la primera fila, y cuenta y favoritos dentro del menú", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Mi cuenta" })).toBeHidden();
    await expect(page.getByRole("link", { name: "Favoritos" })).toBeHidden();
    const logo = await page.getByRole("link", { name: "Aspire, inicio" }).first().boundingBox();
    const carrito = await page
      .getByRole("link", { name: /^Carrito/ })
      .first()
      .boundingBox();
    expect(logo).not.toBeNull();
    expect(carrito).not.toBeNull();
    expect(Math.abs((carrito?.y ?? 0) - (logo?.y ?? 0))).toBeLessThan(40);

    await page.locator("summary", { hasText: "Menú" }).click();
    await expect(page.getByRole("link", { name: "Mi cuenta" })).toBeVisible();
    await page.getByRole("link", { name: "Favoritos" }).click();
    await expect(page).toHaveURL(/\/favoritos$/);
  });
});
