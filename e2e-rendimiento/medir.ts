import type { Browser } from "@playwright/test";
import { devices } from "@playwright/test";

// Carga una página como un celular modesto y mide lo que pesa y lo que tarda. El peso y los saltos
// casi no varían entre corridas; los tiempos dependen de la máquina y por eso se toma la mediana.

/** Red móvil lenta (la de Lighthouse) y un procesador 4 veces más lento que el de la máquina. */
const RED = {
  offline: false,
  latency: 150,
  downloadThroughput: 1_600_000 / 8,
  uploadThroughput: 750_000 / 8,
};
const PROCESADOR = 4;
/** Una tarea del navegador más larga que esto retrasa los toques de la persona. */
const TAREA_LARGA_MS = 50;

export type Medicion = {
  jsKb: number;
  cssKb: number;
  fuentesKb: number;
  imagenesKb: number;
  /** Cuánto se mueve el contenido mientras carga (Cumulative Layout Shift). */
  cls: number;
  /** Cuándo se ve el contenido principal (Largest Contentful Paint). */
  lcpMs: number;
  /** Cuánto tiempo no responde la página mientras carga (Total Blocking Time). */
  tbtMs: number;
};

type Tiempos = { cls: number; lcpMs: number; tbtMs: number };
type VentanaMedida = Window & { __tiempos: Tiempos };
type SaltoDeContenido = PerformanceEntry & { value: number; hadRecentInput: boolean };

export async function medirCarga(browser: Browser, url: string): Promise<Medicion> {
  const contexto = await browser.newContext({ ...devices["Pixel 7"], locale: "es-PE" });
  try {
    const page = await contexto.newPage();
    const cdp = await contexto.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", RED);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: PROCESADOR });

    // Bytes que viajan por la red, ya comprimidos.
    const tipos = new Map<string, string>();
    const bytes = new Map<string, number>();
    cdp.on("Network.responseReceived", (e) => tipos.set(e.requestId, e.type));
    cdp.on("Network.loadingFinished", (e) => {
      const tipo = tipos.get(e.requestId) ?? "Other";
      bytes.set(tipo, (bytes.get(tipo) ?? 0) + e.encodedDataLength);
    });

    await page.addInitScript((tareaLarga) => {
      const t: Tiempos = { cls: 0, lcpMs: 0, tbtMs: 0 };
      (window as unknown as VentanaMedida).__tiempos = t;
      const observar = (type: string, usar: (e: PerformanceEntry) => void) =>
        new PerformanceObserver((lista) => lista.getEntries().forEach(usar)).observe({
          type,
          buffered: true,
        });
      observar("largest-contentful-paint", (e) => {
        t.lcpMs = e.startTime;
      });
      observar("layout-shift", (e) => {
        const salto = e as SaltoDeContenido;
        if (!salto.hadRecentInput) t.cls += salto.value;
      });
      observar("longtask", (e) => {
        t.tbtMs += Math.max(0, e.duration - tareaLarga);
      });
    }, TAREA_LARGA_MS);

    const respuesta = await page.goto(url, { waitUntil: "networkidle" });
    if (respuesta?.status() !== 200) {
      throw new Error(`${url} respondió ${respuesta?.status() ?? "nada"}: no hay qué medir.`);
    }
    const tiempos = await page.evaluate(() => (window as unknown as VentanaMedida).__tiempos);
    const kb = (tipo: string) => (bytes.get(tipo) ?? 0) / 1024;
    return {
      jsKb: kb("Script"),
      cssKb: kb("Stylesheet"),
      fuentesKb: kb("Font"),
      imagenesKb: kb("Image"),
      ...tiempos,
    };
  } finally {
    await contexto.close();
  }
}

export function mediana(valores: readonly number[]): number {
  const orden = [...valores].sort((a, b) => a - b);
  const centro = orden[Math.floor(orden.length / 2)];
  if (centro === undefined) throw new Error("No hay valores que medir.");
  return centro;
}
