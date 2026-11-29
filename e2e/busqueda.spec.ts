import { expect, test, type Page, type TestInfo } from "@playwright/test";

// El límite de búsquedas se cuenta por IP. Cada prueba usa la suya (cabecera x-forwarded-for, que
// en producción pone Caddy) para no gastarse el cupo entre sí.
let contador = 0;
function ipUnica(info: TestInfo): string {
  contador += 1;
  // El proyecto y el trabajador van en la IP: cada trabajador lleva su propio contador y, sin esto,
  // dos podían generar la misma IP en el mismo segundo y gastarse el cupo entre sí.
  const proyecto = info.project.name === "movil" ? 1 : 2;
  const base = proyecto * 10 + info.parallelIndex;
  return `10.${base}.${Math.floor(Date.now() / 1000) % 250}.${contador % 250}`;
}

async function conIp(page: Page, ip: string) {
  await page.route("**/*", (ruta) =>
    ruta.continue({ headers: { ...ruta.request().headers(), "x-forwarded-for": ip } }),
  );
}

test.describe("búsqueda", () => {
  test.beforeEach(async ({ page }, info) => {
    await conIp(page, ipUnica(info));
  });

  test("buscar desde la cabecera lleva a los resultados y conserva el texto", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("search").getByRole("searchbox", { name: "Buscar" }).fill("zapatillas");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/buscar\?q=zapatillas$/);
    await expect(page).toHaveTitle(/Buscar \| Aspire/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Resultados para «zapatillas»",
    );
    await expect(page.getByRole("status")).toHaveText("1 producto");
    await expect(page.getByRole("link", { name: /Zapatilla de running/ })).toBeVisible();
    await expect(page.getByRole("searchbox", { name: "Buscar" })).toHaveValue("zapatillas");
  });

  test("no distingue mayúsculas ni tildes y entiende sinónimos", async ({ page }) => {
    await page.goto("/buscar?q=FÚTBOL");
    await expect(page.getByRole("link", { name: /Pelota de fútbol/ })).toBeVisible();
    await page.goto("/buscar?q=tenis");
    await expect(page.getByRole("link", { name: /Zapatilla de running/ })).toBeVisible();
  });

  test("varios resultados salen ordenados y se puede abrir uno", async ({ page }) => {
    await page.goto("/buscar?q=gris");
    await expect(page.getByRole("status")).toHaveText("2 productos");
    const titulos = await page.locator("article h3").allInnerTexts();
    expect(titulos).toEqual(["Polo dry fit", "Short de entrenamiento"]);
    await page.getByRole("link", { name: /Polo dry fit/ }).click();
    await expect(page).toHaveURL(/\/producto\/EJ-POL-002$/);
  });

  test("sin resultados ofrece ayuda y enlaces a los deportes", async ({ page }) => {
    await page.goto("/buscar?q=xyz");
    await expect(page.getByRole("status")).toHaveText("Sin resultados");
    await expect(page.getByText(/Revisa la ortografía/)).toBeVisible();
    await page.getByRole("link", { name: "Running" }).last().click();
    await expect(page).toHaveURL(/\/deportes\/running$/);
  });

  test("una consulta vacía o sin letras no es un error", async ({ page }) => {
    for (const q of ["", "%20%20", "!!!"]) {
      const respuesta = await page.goto(`/buscar?q=${q}`);
      expect(respuesta?.status()).toBe(200);
      await expect(page.getByRole("status")).toHaveText("Escribe lo que buscas");
    }
    const sinParametro = await page.goto("/buscar");
    expect(sinParametro?.status()).toBe(200);
  });

  test("una consulta demasiado larga se avisa, no se procesa", async ({ page }) => {
    const respuesta = await page.goto(`/buscar?q=${"a".repeat(81)}`);
    expect(respuesta?.status()).toBe(200);
    await expect(page.getByRole("status")).toContainText("demasiado larga");
  });

  test("un parámetro repetido o raro no rompe la página", async ({ page }) => {
    const respuesta = await page.goto("/buscar?q=polo&q=short&x=1");
    expect(respuesta?.status()).toBe(200);
    await expect(page.getByRole("status")).toHaveText("Escribe lo que buscas");
  });

  test("el texto buscado no se interpreta como HTML", async ({ page, request }, info) => {
    const ip = ipUnica(info);
    const sucio = "%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E";
    await page.goto(`/buscar?q=${sucio}`);
    await expect(page.locator("img[onerror]")).toHaveCount(0);
    const html = await (
      await request.get(`/buscar?q=${sucio}`, { headers: { "x-forwarded-for": ip } })
    ).text();
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<img src=\\u003dx");
  });

  test("la página no se deja indexar", async ({ page, request }) => {
    await page.goto("/buscar?q=polo");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    expect(await (await request.get("/robots.txt")).text()).toContain("Disallow:");
  });

  test("no hay desplazamiento horizontal", async ({ page }) => {
    await page.goto("/buscar?q=marca");
    const desborda = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(desborda).toBe(false);
  });
});

test.describe("límite de búsquedas (ADR 0004)", () => {
  test("pasado el límite responde 429 con Retry-After; otra IP no se ve afectada", async ({
    request,
  }, info) => {
    const ip = ipUnica(info);
    const otra = ipUnica(info);
    let ultimo = await request.get("/buscar?q=polo", { headers: { "x-forwarded-for": ip } });
    for (let i = 1; i < 30; i++) {
      ultimo = await request.get("/buscar?q=polo", { headers: { "x-forwarded-for": ip } });
      expect(ultimo.status()).toBe(200);
    }
    const bloqueada = await request.get("/buscar?q=polo", { headers: { "x-forwarded-for": ip } });
    expect(bloqueada.status()).toBe(429);
    expect(Number(bloqueada.headers()["retry-after"])).toBeGreaterThanOrEqual(1);
    expect(bloqueada.headers()["cache-control"]).toContain("no-store");
    expect(await bloqueada.text()).not.toContain("polo");

    const libre = await request.get("/buscar?q=polo", { headers: { "x-forwarded-for": otra } });
    expect(libre.status()).toBe(200);
  });

  test("falsificar el inicio de x-forwarded-for no evita el límite", async ({ request }, info) => {
    const real = ipUnica(info);
    for (let i = 0; i < 30; i++) {
      await request.get("/buscar?q=polo", {
        headers: { "x-forwarded-for": `9.9.${i}.${i}, ${real}` },
      });
    }
    const bloqueada = await request.get("/buscar?q=polo", {
      headers: { "x-forwarded-for": `1.2.3.4, ${real}` },
    });
    expect(bloqueada.status()).toBe(429);
  });

  test("la portada y las demás páginas no cuentan para el límite", async ({ request }, info) => {
    const ip = ipUnica(info);
    for (let i = 0; i < 40; i++) {
      const r = await request.get("/", { headers: { "x-forwarded-for": ip } });
      expect(r.status()).toBe(200);
    }
    const busqueda = await request.get("/buscar?q=polo", { headers: { "x-forwarded-for": ip } });
    expect(busqueda.status()).toBe(200);
  });
});
