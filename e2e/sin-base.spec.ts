import { spawn, type ChildProcess } from "node:child_process";
import { expect, test } from "@playwright/test";

// La base de la tienda no responde: lo que no la necesita se sigue viendo. Levanta su propio servidor
// con el build que ya hicieron las e2e y una base en un puerto cerrado.

const PUERTO = Number(process.env.PORT ?? 3010) + 150;
const URL_SIN_BASE = `http://localhost:${PUERTO}`;
let servidor: ChildProcess;

test.describe("con la base caída @escritorio", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    servidor = spawn(
      process.execPath,
      ["node_modules/next/dist/bin/next", "start", "--port", String(PUERTO)],
      {
        stdio: "ignore",
        env: {
          ...process.env,
          SITE_URL: URL_SIN_BASE,
          DATABASE_URL: "postgres://tienda:sin-uso@127.0.0.1:1/tienda",
          ERP_API_URL: "",
          ERP_API_TOKEN: "",
          AUTH_SECRETO: "e2e-secreto-de-prueba-solo-para-este-servidor-0000",
          CORREO_PROVEEDOR: "resend",
          RESEND_API_KEY: "re_clave_falsa_de_e2e",
          CORREO_REMITENTE: "Aspire <no-responder@example.com>",
        },
      },
    );
    await expect
      .poll(
        () =>
          fetch(`${URL_SIN_BASE}/marca/logo-negro.png`).then(
            (r) => r.ok,
            () => false,
          ),
        {
          timeout: 30_000,
        },
      )
      .toBe(true);
  });
  test.afterAll(() => {
    servidor.kill();
  });

  for (const ruta of [
    "/privacidad",
    "/terminos-y-condiciones",
    "/libro-de-reclamaciones",
    "/ayuda/envios",
    "/ayuda/cambios",
    "/ayuda/tallas",
    "/tiendas",
  ]) {
    test(`${ruta} se ve, con su menú`, async ({ page }) => {
      const respuesta = await page.goto(`${URL_SIN_BASE}${ruta}`);
      expect(respuesta?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(
        page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Mujer" }),
      ).toBeVisible();
    });
  }

  // Un mapa sin fichas diría a los buscadores que los productos ya no existen.
  test("/sitemap.xml falla en vez de salir incompleto", async ({ request }) => {
    expect((await request.get(`${URL_SIN_BASE}/sitemap.xml`)).status()).toBe(500);
  });

  test("/api/salud avisa que la base falla, sin decir por qué", async ({ request }) => {
    const respuesta = await request.get(`${URL_SIN_BASE}/api/salud`);
    expect(respuesta.status()).toBe(503);
    expect(await respuesta.json()).toEqual({ base: "falla", reconciliacion: "desconocida" });
  });

  // «Aún no guardas productos» haría creer que se perdió la lista.
  test("/favoritos muestra el error, no una lista vacía", async ({ page }) => {
    await page.goto(`${URL_SIN_BASE}/favoritos`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("Aún no guardas productos.")).toHaveCount(0);
  });

  // La ficha no puede decir «no encontrado» (404): un buscador retiraría el producto.
  for (const ruta of ["/productos", "/producto/EJ-ZAP-001"]) {
    test(`${ruta} muestra el error propio, sin detalles`, async ({ page }) => {
      const respuesta = await page.goto(`${URL_SIN_BASE}${ruta}`);
      expect(respuesta?.status()).not.toBe(404);
      await expect(page.getByRole("button", { name: "Intentar de nuevo" })).toBeVisible();
      await expect(page.getByText(/postgres|ECONNREFUSED|127\.0\.0\.1/)).toHaveCount(0);
    });
  }
});
