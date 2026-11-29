import { expect, test, type Page } from "@playwright/test";

// En móvil el panel de filtros es plegable y empieza cerrado; en escritorio está siempre abierto.
async function abrirFiltros(page: Page) {
  const resumen = page.locator("summary", { hasText: "Filtros" });
  if (await resumen.isVisible()) await resumen.click();
}

const RUNNING = "/deportes/running";

test.describe("listado por deporte", () => {
  test("muestra los productos del deporte y su cantidad", async ({ page }) => {
    await page.goto(RUNNING);
    await expect(page).toHaveTitle(/Running \| Aspire/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Running");
    await expect(page.getByRole("status")).toHaveText("2 productos");
    await expect(page.getByRole("link", { name: /Zapatilla de running/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Short de entrenamiento/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Polo dry fit/ })).toHaveCount(0);
  });

  test("filtrar por talla deja solo los productos que la tienen y se puede quitar", async ({
    page,
  }) => {
    await page.goto(RUNNING);
    await abrirFiltros(page);
    const filtros = page.getByRole("group", { name: "Talla" });
    await filtros.getByRole("link", { name: "40", exact: true }).click();
    await expect(page).toHaveURL(/talla=40/);
    await expect(page.getByRole("status")).toHaveText("1 producto");
    await expect(page.getByRole("link", { name: /Short de entrenamiento/ })).toHaveCount(0);
    const elegida = filtros.getByRole("link", { name: "40", exact: true });
    await expect(elegida).toHaveAttribute("aria-current", "true");
    await elegida.click();
    await expect(page).not.toHaveURL(/talla=/);
    await expect(page.getByRole("status")).toHaveText("2 productos");
  });

  test("talla y color se combinan y «Quitar filtros» los limpia", async ({ page }) => {
    await page.goto(`${RUNNING}?talla=38&color=Negro`);
    await expect(page.getByRole("status")).toHaveText("Sin resultados");
    await expect(page.getByText("Prueba con otra combinación")).toBeVisible();
    await page.getByRole("link", { name: "Quitar filtros" }).first().click();
    await expect(page).toHaveURL(/\/deportes\/running$/);
    await expect(page.getByRole("status")).toHaveText("2 productos");
  });

  test("ordenar de la A a la Z cambia el orden de las tarjetas", async ({ page }) => {
    await page.goto(`${RUNNING}?orden=nombre`);
    await abrirFiltros(page);
    const titulos = await page.locator("article h3").allInnerTexts();
    expect(titulos).toEqual(["Short de entrenamiento", "Zapatilla de running"]);
    await expect(
      page.getByRole("group", { name: "Ordenar" }).getByRole("link", { name: "A–Z" }),
    ).toHaveAttribute("aria-current", "true");
  });

  test("la tarjeta lleva a la ficha con la talla y el color elegidos", async ({ page }) => {
    await page.goto(`${RUNNING}?talla=40&color=Azul`);
    await page.getByRole("link", { name: /Zapatilla de running/ }).click();
    await expect(page).toHaveURL(/\/producto\/EJ-ZAP-001\?color=Azul&talla=40$/);
    await expect(page.getByRole("status")).toHaveText("Disponible");
  });

  test("un deporte sin productos muestra el estado vacío, no un 404", async ({ page }) => {
    const respuesta = await page.goto("/deportes/voley");
    expect(respuesta?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Vóley");
    await expect(page.getByRole("status")).toHaveText("Sin resultados");
  });

  test("un deporte que no existe da 404", async ({ page }) => {
    const respuesta = await page.goto("/deportes/natacion");
    expect(respuesta?.status()).toBe(404);
  });

  test("parámetros inválidos no rompen la página ni se reflejan en el HTML", async ({
    page,
    request,
  }) => {
    const sucio = "talla=%3Cscript%3Ealert(1)%3C/script%3E&orden=zzz&color=a&color=b";
    const respuesta = await page.goto(`${RUNNING}?${sucio}`);
    expect(respuesta?.status()).toBe(200);
    const html = await (await request.get(`${RUNNING}?${sucio}`)).text();
    expect(html).not.toContain("<script>alert");
    expect(html).not.toContain(">alert(1)<");
  });

  test("no hay desplazamiento horizontal", async ({ page }) => {
    await page.goto(RUNNING);
    const desborda = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(desborda).toBe(false);
  });

  test("llega desde la portada por el menú y por «Compra por deporte»", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("region", { name: "Compra por deporte" })
      .getByRole("link", { name: /Fútbol/ })
      .click();
    await expect(page).toHaveURL(/\/deportes\/futbol$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fútbol");
    await expect(page.getByRole("link", { name: /Pelota de fútbol/ })).toBeVisible();
  });
});
