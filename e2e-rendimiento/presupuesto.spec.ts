import { appendFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { mediana, medirCarga, type Medicion } from "./medir";

// Presupuesto de rendimiento (ADR 0002; docs/guias/rendimiento.md). Corre después de las demás e2e,
// una página a la vez: en paralelo, las pruebas se robarían procesador y los tiempos no valdrían.

const TOPES = { jsKb: 170, cssKb: 12, fuentesKb: 110, cls: 0.1, lcpMs: 2_500 } as const;
/** Solo avisa: depende demasiado de la máquina de la CI. */
const AVISO_TBT_MS = 600;
const CARGAS = 3;

const PAGINAS = [
  ["portada", "/"],
  ["deporte", "/deportes/running"],
  ["producto", "/producto/EJ-ZAP-001"],
  ["búsqueda", "/buscar?q=zapatilla"],
  ["carrito", "/carrito"],
  ["ingreso", "/cuenta/ingresar"],
] as const;

const resumen = process.env.GITHUB_STEP_SUMMARY;
const publicar = (texto: string) => {
  if (resumen) appendFileSync(resumen, `${texto}\n`);
};

test.beforeAll(() => {
  publicar(
    "### Rendimiento en un celular simulado\n\n" +
      "| Página | JS | CSS | Fuentes | Imágenes | CLS | LCP | TBT |\n|---|---|---|---|---|---|---|---|",
  );
});

for (const [nombre, ruta] of PAGINAS) {
  test(`${nombre} cumple el presupuesto de rendimiento`, async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    const url = new URL(ruta, baseURL).href;
    // La primera carga despierta al servidor y no se cuenta.
    await medirCarga(browser, url);
    const cargas: Medicion[] = [];
    for (let i = 0; i < CARGAS; i++) cargas.push(await medirCarga(browser, url));
    const de = (clave: keyof Medicion) => mediana(cargas.map((c) => c[clave]));

    const kb = (clave: keyof Medicion) => `${de(clave).toFixed(1)} KB`;
    const ms = (clave: keyof Medicion) => `${de(clave).toFixed(0)} ms`;
    const fila = [
      nombre,
      kb("jsKb"),
      kb("cssKb"),
      kb("fuentesKb"),
      kb("imagenesKb"),
      de("cls").toFixed(3),
      ms("lcpMs"),
      ms("tbtMs"),
    ].join(" | ");
    console.log(`página | JS | CSS | fuentes | imágenes | CLS | LCP | TBT: ${fila}`);
    publicar(`| ${fila} |`);
    if (de("tbtMs") > AVISO_TBT_MS) {
      const aviso = `${nombre}: la página no responde durante ${ms("tbtMs")} (aviso desde ${AVISO_TBT_MS} ms).`;
      console.log(process.env.CI ? `::warning title=Rendimiento::${aviso}` : aviso);
    }

    // Un cero diría que no se midió, no que la página es perfecta.
    for (const clave of ["jsKb", "cssKb", "fuentesKb", "lcpMs"] as const) {
      expect(de(clave), `${clave} sin medir`).toBeGreaterThan(0);
    }
    for (const [clave, tope] of Object.entries(TOPES) as [keyof typeof TOPES, number][]) {
      expect.soft(de(clave), `${clave} supera el presupuesto`).toBeLessThanOrEqual(tope);
    }
  });
}
