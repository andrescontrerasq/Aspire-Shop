import { expect, test } from "@playwright/test";

// Catálogo de ejemplo sembrado por los aplicadores de eventos: 4 productos a la venta; solo la
// zapatilla es «Nuevo» y ninguno tiene precio anterior, así que no hay ofertas.

test.describe("listados de la tienda", () => {
  test("/productos muestra todo el catálogo con sus filtros", async ({ page }) => {
    await page.goto("/productos");
    await expect(page).toHaveTitle(/Productos \| Aspire/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Productos");
    await expect(page.getByRole("status")).toHaveText("4 productos");
    await page.goto("/productos?publico=hombre");
    await expect(page.getByRole("link", { name: /Short de entrenamiento/ })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Polo dry fit/ })).toBeVisible();
  });

  test("/novedades muestra solo lo nuevo", async ({ page }) => {
    await page.goto("/novedades");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Novedades");
    await expect(page.getByRole("status")).toHaveText("1 producto");
    await expect(page.getByRole("link", { name: /Zapatilla de running/ })).toBeVisible();
  });

  test("/ofertas sin productos rebajados muestra el estado vacío, no un 404", async ({ page }) => {
    const respuesta = await page.goto("/ofertas");
    expect(respuesta?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ofertas");
    await expect(page.getByText("Por ahora no hay ofertas")).toBeVisible();
    // Salida del estado vacío: de aquí se llega al catálogo completo.
    await page.getByRole("main").getByRole("link", { name: "Ver todos los productos" }).click();
    await expect(page).toHaveURL(/\/productos$/);
    await expect(page.getByRole("status")).toHaveText("4 productos");
  });

  test("/deportes lista los deportes con productos y enlaza a cada uno", async ({ page }) => {
    await page.goto("/deportes");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Deportes");
    // Solo el contenido: el menú de la cabecera también enlaza a los deportes.
    const contenido = page.getByRole("main");
    await expect(contenido.getByRole("link", { name: /Running/ })).toBeVisible();
    await expect(contenido.getByRole("link", { name: /Vóley/ })).toHaveCount(0);
    await contenido.getByRole("link", { name: /Running/ }).click();
    await expect(page).toHaveURL(/\/deportes\/running$/);
  });

  test("los botones de la portada ya no dan 404", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Comprar ahora" }).click();
    await expect(page).toHaveURL(/\/productos$/);
    await page.goto("/");
    await page.getByRole("link", { name: "Ver novedades" }).click();
    await expect(page).toHaveURL(/\/novedades$/);
  });

  test("«Ver todos los deportes» y «Ver todo» de la portada llegan a su página", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Ver todos los deportes" }).click();
    await expect(page).toHaveURL(/\/deportes$/);
    await page.goto("/");
    await page.getByRole("link", { name: "Ver todo", exact: true }).click();
    await expect(page).toHaveURL(/\/productos$/);
  });

  test("parámetros inválidos no rompen la página", async ({ page }) => {
    const respuesta = await page.goto("/productos?publico=perro&desde=abc&orden=zzz");
    expect(respuesta?.status()).toBe(200);
    await expect(page.getByRole("status")).toHaveText("4 productos");
  });

  test("no hay desplazamiento horizontal", async ({ page }) => {
    for (const ruta of ["/productos", "/deportes", "/ofertas"]) {
      await page.goto(ruta);
      const desborda = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(desborda, ruta).toBe(false);
    }
  });
});

test.describe("página 404", () => {
  test("una ruta que no existe da 404 con la marca y sin indexar", async ({ page }) => {
    const respuesta = await page.goto("/esto-no-existe");
    expect(respuesta?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { level: 1, name: "No encontramos esta página" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Ir a la portada" })).toBeVisible();
    // El layout y la página pueden poner su propia etiqueta: basta con que alguna diga noindex.
    await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
  });

  test("un producto que no existe también muestra la 404 con marca", async ({ page }) => {
    const respuesta = await page.goto("/producto/NO-EXISTE");
    expect(respuesta?.status()).toBe(404);
    await expect(page.getByRole("link", { name: "Ver todos los productos" })).toBeVisible();
  });
});
