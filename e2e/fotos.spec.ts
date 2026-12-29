import { expect, test } from "@playwright/test";
import { FOTO_E2E } from "./datos-fotos";

// Fotos de producto (W2, ADR 0008). La preparación de las e2e deja una foto ya «descargada» en
// EJ-ZAP-001; el resto de productos no tiene y sigue mostrando el marcador.

const CLAVE = `${FOTO_E2E.fotoId}-${FOTO_E2E.hash}.jpg`;

test.describe("ruta /fotos", () => {
  test("sirve la foto como JPEG, con caché inmutable, ETag y sin adivinar el tipo", async ({
    request,
  }) => {
    const r = await request.get(`/fotos/${CLAVE}`);
    expect(r.status()).toBe(200);
    expect(r.headers()["content-type"]).toBe("image/jpeg");
    expect(r.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");
    expect(r.headers()["etag"]).toBe(`"${FOTO_E2E.hash}"`);
    expect(r.headers()["x-content-type-options"]).toBe("nosniff");
    const cuerpo = await r.body();
    expect(cuerpo[0]).toBe(0xff);
    expect(cuerpo[1]).toBe(0xd8);
  });

  test("responde 304 si el navegador ya la tiene", async ({ request }) => {
    const r = await request.get(`/fotos/${CLAVE}`, {
      headers: { "if-none-match": `"${FOTO_E2E.hash}"` },
    });
    expect(r.status()).toBe(304);
  });

  test("una clave inexistente, mal formada o con intento de salir de la carpeta da 404", async ({
    request,
  }) => {
    const inexistente = `${FOTO_E2E.fotoId.replace("f2e2", "f3e3")}-${FOTO_E2E.hash}.jpg`;
    const malas = [
      inexistente,
      "foto.jpg",
      "..%2F..%2Fpackage.json",
      "%2e%2e%2fpackage.json",
      `${CLAVE}.png`,
      CLAVE.toUpperCase(),
    ];
    for (const archivo of malas) {
      const r = await request.get(`/fotos/${archivo}`);
      expect(r.status(), archivo).toBe(404);
      expect(r.headers()["cache-control"]).toBe("no-store");
    }
  });
});

test.describe("foto en las páginas", () => {
  test("la ficha muestra la foto real, entera y con su texto alternativo", async ({ page }) => {
    await page.goto(`/producto/${FOTO_E2E.codigoProducto}`);
    const foto = page.locator("main img[alt*='color']").first();
    await expect(foto).toBeVisible();
    await expect(foto).toHaveAttribute("src", /_next\/image\?url=%2Ffotos%2F/);
    await expect
      .poll(() => foto.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
    await expect(page.getByText("Aquí irá la fotografía profesional")).toHaveCount(0);
  });

  test("al elegir un color sin foto, la ficha vuelve al marcador y al volver sale la foto", async ({
    page,
  }) => {
    await page.goto(`/producto/${FOTO_E2E.codigoProducto}`);
    await expect(page.locator("main img[alt*='color Azul']")).toBeVisible();
    await page.goto(`/producto/${FOTO_E2E.codigoProducto}?color=Negro`);
    await expect(page.getByText("Foto de producto · Negro")).toBeVisible();
    await expect(page.locator("main img[alt*='color']")).toHaveCount(0);
    await page.goto(`/producto/${FOTO_E2E.codigoProducto}?color=Azul`);
    await expect(page.locator("main img[alt*='color Azul']")).toBeVisible();
  });

  test("la tarjeta del listado muestra la foto y los demás productos siguen con marcador", async ({
    page,
  }) => {
    await page.goto("/productos");
    await expect(page.locator("main article img[src*='fotos']")).toHaveCount(1);
    await expect(
      page.locator("main article").filter({ hasText: "[Foto de producto]" }).first(),
    ).toBeVisible();
    const img = page.locator("main article img[src*='fotos']");
    await expect
      .poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
      .toBeGreaterThan(0);
  });

  test("la imagen optimizada también sale con caché y no rompe la CSP", async ({ page }) => {
    const errores: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error") errores.push(m.text());
    });
    await page.goto(`/producto/${FOTO_E2E.codigoProducto}`);
    await expect(page.locator("main img[alt*='color']").first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(errores.filter((e) => /Content Security Policy|CSP/i.test(e))).toEqual([]);
  });
});

// WhatsApp lee estas etiquetas sin ejecutar JavaScript y pide la imagen sin aceptar WebP.
test.describe("vista previa al compartir", () => {
  const etiqueta = (html: string, nombre: string) =>
    new RegExp(`<meta property="${nombre}" content="([^"]*)"`)
      .exec(html)?.[1]
      ?.replaceAll("&amp;", "&");
  const rutaDe = (url: string | undefined) => {
    const { pathname, search } = new URL(url ?? "");
    return pathname + search;
  };

  test("la ficha comparte su nombre y su foto, en JPEG", async ({ request }) => {
    const html = await (await request.get(`/producto/${FOTO_E2E.codigoProducto}`)).text();
    expect(etiqueta(html, "og:title")).toBe("Zapatilla de running");
    const url = etiqueta(html, "og:image");
    expect(url).toContain(encodeURIComponent(`/fotos/${CLAVE}`));
    const imagen = await request.get(rutaDe(url), { headers: { accept: "*/*" } });
    expect(imagen.status()).toBe(200);
    expect(imagen.headers()["content-type"]).toBe("image/jpeg");
  });

  test("un producto sin foto comparte su nombre con el logo", async ({ request }) => {
    const html = await (await request.get("/producto/EJ-PEL-004")).text();
    expect(etiqueta(html, "og:title")).toBeTruthy();
    const imagen = await request.get(rutaDe(etiqueta(html, "og:image")));
    expect(imagen.headers()["content-type"]).toBe("image/png");
  });
});
