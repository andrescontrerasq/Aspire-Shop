import { expect, test, type Page } from "@playwright/test";

test.describe("política de privacidad", () => {
  test("se abre desde el pie y trae las secciones de la Ley 29733", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Política de privacidad" }).click();
    await expect(page).toHaveURL(/\/privacidad$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Política de privacidad" }),
    ).toBeVisible();
    for (const titulo of [
      "Qué datos recogemos",
      "Para qué los usamos",
      "Con quién los compartimos",
      "Tus derechos",
      "Cuánto tiempo los conservamos",
    ]) {
      await expect(page.getByRole("heading", { level: 2, name: titulo })).toBeVisible();
    }
  });

  test("avisa de forma visible si faltan los datos de la empresa", async ({ page }) => {
    // El entorno de pruebas no define EMPRESA_*: no se inventa ningún dato.
    await page.goto("/privacidad");
    await expect(page.getByRole("note")).toContainText("datos de la empresa");
  });
});

test.describe("Libro de Reclamaciones", () => {
  async function llenar(page: Page) {
    await page.getByLabel("Tipo de documento").selectOption("dni");
    await page.getByLabel("Número de documento").fill("45678912");
    await page.getByLabel("Nombre completo").fill("Ana Pérez Rojas");
    await page.getByLabel("Domicilio").fill("Jr. Ejemplo 456, Miraflores, Lima");
    await page.getByLabel("Correo electrónico").fill("ana@ejemplo.pe");
    await page.getByLabel("Descripción del producto o servicio").fill("Zapatilla de running");
    await page.getByLabel("Detalle").fill("La suela se despegó a la segunda semana de uso.");
    await page.getByLabel("Pedido del consumidor").fill("Solicito el cambio por un par nuevo.");
  }

  test("se abre desde el pie y muestra el formulario", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Libro de Reclamaciones" }).click();
    await expect(page).toHaveURL(/\/libro-de-reclamaciones$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Libro de Reclamaciones" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Enviar" })).toBeVisible();
  });

  test("sin aceptar el tratamiento de datos no se envía y se explica el error", async ({
    page,
  }) => {
    await page.goto("/libro-de-reclamaciones");
    await llenar(page);
    await page.getByRole("button", { name: "Enviar" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Debes aceptar" })).toBeVisible();
    // Lo ya escrito se conserva.
    await expect(page.getByLabel("Nombre completo")).toHaveValue("Ana Pérez Rojas");
  });

  test("un envío válido muestra la constancia con el número", async ({ page }) => {
    await page.goto("/libro-de-reclamaciones");
    await llenar(page);
    await page.getByLabel(/Acepto el tratamiento de mis datos/).check();
    await page.getByRole("button", { name: "Enviar" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Recibimos tu reclamo" }),
    ).toBeVisible();
    await expect(page.getByText(/R-\d{4}-\d{6}/)).toBeVisible();
    // La constancia nunca se indexa.
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });
});

test.describe("términos y páginas de ayuda", () => {
  const paginas = [
    { enlace: "Términos y condiciones", ruta: /\/terminos-y-condiciones$/ },
    { enlace: "Envíos y recojo", ruta: /\/ayuda\/envios$/ },
    { enlace: "Cambios y devoluciones", ruta: /\/ayuda\/cambios$/ },
    { enlace: "Guía de tallas", ruta: /\/ayuda\/tallas$/ },
    { enlace: "Nuestras tiendas", ruta: /\/tiendas$/ },
  ];
  for (const { enlace, ruta } of paginas) {
    test(`«${enlace}» abre desde el pie y no da 404`, async ({ page }) => {
      await page.goto("/");
      await page.getByRole("contentinfo").getByRole("link", { name: enlace }).click();
      await expect(page).toHaveURL(ruta);
      await expect(page.getByRole("heading", { level: 1, name: enlace })).toBeVisible();
    });
  }

  test("lo que depende del negocio queda como «por confirmar», no inventado", async ({ page }) => {
    await page.goto("/ayuda/envios");
    await expect(page.getByText("Por confirmar:").first()).toBeVisible();
  });

  // Con el ERP: `e2e-pago/tiendas.spec.ts`.
  test("sin el ERP, la página de tiendas lo dice y no inventa direcciones", async ({ page }) => {
    await page.goto("/tiendas");
    await expect(page.getByText("Ahora no podemos mostrar las direcciones")).toBeVisible();
    await expect(page.locator("main section")).toHaveCount(0);
  });
});
