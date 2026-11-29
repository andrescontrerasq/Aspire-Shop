import { expect, test } from "@playwright/test";

// Maqueta de la portada: estructura, accesibilidad básica y reglas de la tienda (sin precios inventados).
test.describe("portada: secciones", () => {
  test("tiene los puntos de referencia de la página", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(page.getByRole("main")).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();
    await expect(page.getByRole("search")).toBeVisible();
  });

  test("tiene un solo h1 y un h2 por sección", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    for (const titulo of ["Compra por deporte", "Lo más buscado", "¿Dudas con tu talla?"]) {
      await expect(page.getByRole("heading", { level: 2, name: titulo })).toBeVisible();
    }
  });

  test("no muestra precios que el ERP no ha enviado", async ({ page }) => {
    await page.goto("/");
    const productos = page.getByRole("region", { name: "Lo más buscado" }).getByRole("listitem");
    await expect(productos).toHaveCount(4);
    await expect(productos.first()).toContainText("Precio por confirmar");
  });

  test("el pie enlaza al Libro de Reclamaciones", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("contentinfo").getByRole("link", { name: "Libro de Reclamaciones" }),
    ).toBeVisible();
  });

  test("en escritorio el menú principal está a la vista", async ({ page, isMobile }) => {
    test.skip(isMobile, "En móvil el menú va plegado");
    await page.goto("/");
    const menu = page.getByRole("navigation", { name: "Principal" });
    await expect(menu.getByRole("link", { name: "Running" })).toBeVisible();
  });

  test("en móvil el menú se abre con el teclado", async ({ page, isMobile }) => {
    test.skip(!isMobile, "En escritorio el menú no va plegado");
    await page.goto("/");
    const menu = page.getByRole("navigation", { name: "Menú" });
    await expect(menu.getByRole("link", { name: "Running" })).toBeHidden();
    await page.getByRole("banner").locator("summary").focus();
    await page.keyboard.press("Enter");
    await expect(menu.getByRole("link", { name: "Running" })).toBeVisible();
  });
});
