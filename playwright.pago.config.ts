import { defineConfig, devices } from "@playwright/test";
import { CARPETA_FOTOS_E2E } from "./e2e/datos-fotos";
import { PUERTO_ERP, PUERTO_TIENDA, SECRETO_EVENTOS_E2E } from "./e2e/datos-pago";

// e2e del pago. Van aparte de las demás porque el build de producción rechaza, a propósito, un ERP
// por http y la pasarela simulada: aquí la tienda corre con `next dev` contra un ERP falso.
const url = `http://localhost:${PUERTO_TIENDA}`;
process.env.FOTOS_CARPETA = CARPETA_FOTOS_E2E;

export default defineConfig({
  testDir: "./e2e-pago",
  globalSetup: "./e2e/preparar-catalogo.ts",
  // `next dev` compila cada ruta la primera vez.
  timeout: 90_000,
  expect: { timeout: 20_000 },
  fullyParallel: true,
  workers: 2,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  outputDir: "test-results/pago",
  use: { baseURL: url, locale: "es-PE", timezoneId: "America/Lima", trace: "on-first-retry" },
  projects: [
    { name: "escritorio", use: { ...devices["Desktop Chrome"] } },
    { name: "movil", use: { ...devices["Pixel 7"] } },
    // Al final y de a una: el modo del ERP falso (apagado, colgado) vale para todas las pruebas.
    {
      name: "fallos",
      testDir: "./e2e-fallos",
      dependencies: ["escritorio", "movil"],
      fullyParallel: false,
      use: { ...devices["Pixel 7"] },
    },
  ],
  webServer: [
    {
      command: "pnpm exec tsx e2e/erp-falso.ts",
      env: { PORT: String(PUERTO_ERP) },
      url: `http://127.0.0.1:${PUERTO_ERP}/salud`,
      reuseExistingServer: false,
      stderr: "pipe",
    },
    {
      command: `pnpm exec next dev --port ${PUERTO_TIENDA}`,
      env: {
        SITE_URL: url,
        FOTOS_CARPETA: CARPETA_FOTOS_E2E,
        DATABASE_URL: process.env.DATABASE_URL ?? "postgres://tienda:sin-uso@localhost:5433/tienda",
        ERP_API_URL: `http://127.0.0.1:${PUERTO_ERP}`,
        ERP_API_TOKEN: "token-de-prueba-del-erp-falso-0000000000",
        PEDIDOS_WEB_ACTIVOS: "true",
        EVENTOS_SECRETO_ACTUAL: SECRETO_EVENTOS_E2E,
        CUPON_LIMITE_GLOBAL_POR_MINUTO: "1000",
        ENVIO_LIMITE_GLOBAL_POR_MINUTO: "1000",
        CHECKOUT_LIMITE_GLOBAL_POR_MINUTO: "1000",
        PAGO_LIMITE_GLOBAL_POR_MINUTO: "1000",
        HISTORIAL_LIMITE_GLOBAL_POR_MINUTO: "1000",
        CANJE_LIMITE_GLOBAL_POR_MINUTO: "1000",
        AUTH_SECRETO: "e2e-secreto-de-prueba-solo-para-este-servidor-0000",
        CORREO_PROVEEDOR: "simulador",
      },
      // Un archivo fijo: el servidor arranca antes de la siembra y una página dejaría en memoria el
      // catálogo de antes (ADR 0009).
      url: `${url}/marca/logo-negro.png`,
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
