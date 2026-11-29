import { expect, test, type Page } from "@playwright/test";

// En móvil el panel de filtros es plegable y empieza cerrado; en escritorio está siempre abierto.
async function abrirFiltros(page: Page) {
  const resumen = page.locator("summary", { hasText: "Filtros" });
  if (await resumen.isVisible()) await resumen.click();
}

// Catálogo de ejemplo: la zapatilla y la pelota son unisex, el short es de mujer y el polo de
// hombre. Sin precios (los pone el ERP), así que no se ofrece orden ni rango de precio.

test.describe("páginas de público", () => {
  test("/mujer trae lo de mujer y lo unisex, no lo de hombre", async ({ page }) => {
    await page.goto("/mujer");
    await expect(page).toHaveTitle(/Mujer \| Aspire/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mujer");
    await expect(page.getByRole("status")).toHaveText("3 productos");
    await expect(page.getByRole("link", { name: /Short de entrenamiento/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Zapatilla de running/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Polo dry fit/ })).toHaveCount(0);
  });

  test("/hombre trae lo de hombre y lo unisex, no lo de mujer", async ({ page }) => {
    await page.goto("/hombre");
    await expect(page.getByRole("status")).toHaveText("3 productos");
    await expect(page.getByRole("link", { name: /Polo dry fit/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Short de entrenamiento/ })).toHaveCount(0);
  });

  test("el público lo fija la ruta: ?publico= se ignora y no hay grupo «Para»", async ({
    page,
  }) => {
    await page.goto("/mujer?publico=hombre");
    await expect(page.getByRole("status")).toHaveText("3 productos");
    await abrirFiltros(page);
    await expect(page.getByRole("group", { name: "Para" })).toHaveCount(0);
  });

  test("sigue filtrando por talla dentro de la página y no escribe el público en la URL", async ({
    page,
  }) => {
    await page.goto("/mujer");
    await abrirFiltros(page);
    await page
      .getByRole("group", { name: "Talla" })
      .getByRole("link", { name: "M", exact: true })
      .click();
    await expect(page).toHaveURL(/\/mujer\?talla=M$/);
    await expect(page.getByRole("status")).toHaveText("1 producto");
  });

  test("el menú lleva a /mujer y /hombre", async ({ page }) => {
    await page.goto("/");
    // En móvil el menú es plegable; en escritorio la navegación está a la vista.
    const resumen = page.locator("summary", { hasText: "Menú" });
    if (await resumen.isVisible()) await resumen.click();
    await page.getByRole("link", { name: "Mujer", exact: true }).first().click();
    await expect(page).toHaveURL(/\/mujer$/);
  });
});

test.describe("filtro «Para» en el listado por deporte", () => {
  test("ofrece solo los públicos que existen y filtra", async ({ page }) => {
    await page.goto("/deportes/training");
    await abrirFiltros(page);
    const para = page.getByRole("group", { name: "Para" });
    await expect(para.getByRole("link")).toHaveText(["Hombre"]);
    await para.getByRole("link", { name: "Hombre" }).click();
    await expect(page).toHaveURL(/publico=hombre/);
    await expect(page.getByRole("link", { name: /Polo dry fit/ })).toBeVisible();
  });

  test("un público que no corresponde deja la lista vacía y se puede quitar", async ({ page }) => {
    await page.goto("/deportes/training?publico=mujer");
    await expect(page.getByRole("status")).toHaveText("Sin resultados");
    await page.getByRole("link", { name: "Quitar filtros" }).first().click();
    await expect(page).not.toHaveURL(/publico=/);
    await expect(page.getByRole("status")).toHaveText("1 producto");
  });

  test("un público inválido se ignora", async ({ page }) => {
    const respuesta = await page.goto("/deportes/training?publico=perro&desde=abc");
    expect(respuesta?.status()).toBe(200);
    await expect(page.getByRole("status")).toHaveText("1 producto");
  });
});

test.describe("precio", () => {
  test("sin precios del ERP no se ofrece orden ni rango de precio", async ({ page }) => {
    await page.goto("/deportes/running");
    await abrirFiltros(page);
    await expect(page.getByRole("link", { name: /Precio: menor a mayor/ })).toHaveCount(0);
    await expect(page.getByRole("form", { name: "Precio" })).toHaveCount(0);
  });

  test("un rango en la URL sin precios no deja productos y no rompe la página", async ({
    page,
  }) => {
    const respuesta = await page.goto("/deportes/running?desde=10&hasta=100&orden=precio-menor");
    expect(respuesta?.status()).toBe(200);
    await expect(page.getByRole("status")).toHaveText("Sin resultados");
  });
});
