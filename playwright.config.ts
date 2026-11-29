import { defineConfig, devices } from "@playwright/test";

// Las e2e corren contra el build de producción (con su CSP real) 100 puertos más arriba, para
// no chocar con un `pnpm dev` encendido. Mismo criterio que el ERP (ERP-0014).
const puerto = Number(process.env.PORT ?? 3010) + 100;
const url = `http://localhost:${puerto}`;

export default defineConfig({
  testDir: "./e2e",
  // Las páginas leen el catálogo de la base: se siembra el de ejemplo antes de las pruebas.
  globalSetup: "./e2e/preparar-catalogo.ts",
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: 2,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: url,
    locale: "es-PE",
    timezoneId: "America/Lima",
    trace: "on-first-retry",
  },
  // La mayoría de clientes llega desde el celular: se prueba en móvil y en escritorio.
  projects: [
    { name: "escritorio", use: { ...devices["Desktop Chrome"] } },
    // Las pruebas de teclado (@escritorio) no aplican a un celular táctil.
    { name: "movil", use: { ...devices["Pixel 7"] }, grepInvert: /@escritorio/ },
  ],
  webServer: {
    command: `pnpm build && pnpm exec next start --port ${puerto}`,
    env: {
      SITE_URL: url,
      SITE_INDEXABLE: "false",
      DATABASE_URL: process.env.DATABASE_URL ?? "postgres://tienda:sin-uso@localhost:5433/tienda",
      // Las pruebas envían varios reclamos desde la misma IP (escritorio y móvil): sin esto el
      // límite de 3 por minuto devolvería 429.
      RECLAMOS_LIMITE_POR_MINUTO: "100",
    },
    url,
    reuseExistingServer: false,
    timeout: 600_000,
    stdout: "pipe",
  },
});
