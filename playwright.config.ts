import { defineConfig, devices } from "@playwright/test";
import { CARPETA_FOTOS_E2E } from "./e2e/datos-fotos";

// Las e2e corren contra el build de producción (con su CSP real) 100 puertos más arriba, para
// no chocar con un `pnpm dev` encendido. Mismo criterio que el ERP (ERP-0014).
const puerto = Number(process.env.PORT ?? 3010) + 100;
const url = `http://localhost:${puerto}`;

// El servidor y la preparación de las e2e usan la misma carpeta de fotos.
process.env.FOTOS_CARPETA = CARPETA_FOTOS_E2E;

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
    // Al final y de a una página: midiendo a la vez que otras pruebas, los tiempos no valdrían. Sin
    // reintentos, para que un tope superado no pase por suerte.
    {
      name: "rendimiento",
      testDir: "./e2e-rendimiento",
      dependencies: ["escritorio", "movil"],
      fullyParallel: false,
      retries: 0,
    },
  ],
  webServer: {
    command: `pnpm build && pnpm exec next start --port ${puerto}`,
    env: {
      SITE_URL: url,
      SITE_INDEXABLE: "false",
      FOTOS_CARPETA: CARPETA_FOTOS_E2E,
      DATABASE_URL: process.env.DATABASE_URL ?? "postgres://tienda:sin-uso@localhost:5433/tienda",
      // Las pruebas envían varios reclamos desde la misma IP (escritorio y móvil): sin esto el
      // límite de 3 por minuto devolvería 429.
      RECLAMOS_LIMITE_POR_MINUTO: "100",
      CUPON_LIMITE_POR_MINUTO: "1000",
      ENVIO_LIMITE_POR_MINUTO: "1000",
      CUPON_LIMITE_GLOBAL_POR_MINUTO: "1000",
      ENVIO_LIMITE_GLOBAL_POR_MINUTO: "1000",
      // Sin ERP: las e2e prueban cómo se ve el carrito cuando no se puede revisar un cupón.
      ERP_API_URL: "",
      ERP_API_TOKEN: "",
      // Cuentas (ADR 0007). `next start` corre en producción, donde el simulador de correo no se
      // acepta: se usa Resend con valores falsos (ninguna prueba envía correo; los datos son de
      // prueba y solo valen para este servidor).
      AUTH_SECRETO: "e2e-secreto-de-prueba-solo-para-este-servidor-0000",
      CORREO_PROVEEDOR: "resend",
      RESEND_API_KEY: "re_clave_falsa_de_e2e",
      CORREO_REMITENTE: "Aspire <no-responder@example.com>",
    },
    // Un archivo fijo: el servidor arranca antes de la siembra y una página dejaría en memoria el
    // catálogo de antes (ADR 0009).
    url: `${url}/marca/logo-negro.png`,
    reuseExistingServer: false,
    timeout: 600_000,
    stdout: "pipe",
  },
});
