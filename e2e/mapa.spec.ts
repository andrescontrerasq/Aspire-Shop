import { expect, test } from "@playwright/test";

test("cada página del mapa existe y declara esa misma dirección como la suya", async ({
  request,
}) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]!);
  expect(urls.some((url) => url.endsWith("/producto/EJ-ZAP-001"))).toBe(true);
  expect(urls.some((url) => /\/deportes\/.+/.test(url))).toBe(true);

  const sinBarra = (url: string) => url.replace(/\/$/, "");
  for (const url of urls) {
    const respuesta = await request.get(url);
    expect(respuesta.status(), url).toBe(200);
    const canonica = /<link rel="canonical" href="([^"]+)"/.exec(await respuesta.text())?.[1];
    expect(sinBarra(canonica ?? "sin dirección canónica"), url).toBe(sinBarra(url));
  }
});
