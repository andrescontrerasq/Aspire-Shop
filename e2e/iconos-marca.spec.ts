import { expect, test } from "@playwright/test";

// Favicon, icono de Apple e imagen para compartir: existen, son PNG y están enlazados en el <head>.

test.describe("imágenes de marca", () => {
  test("el head enlaza favicon, icono de Apple e imagen para compartir", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('link[rel="icon"]').first()).toHaveAttribute("href", /icon/);
    await expect(page.locator('link[rel="apple-touch-icon"]').first()).toHaveAttribute(
      "href",
      /apple-icon/,
    );
    await expect(page.locator('meta[property="og:image"]').first()).toHaveAttribute(
      "content",
      /opengraph-image/,
    );
  });

  test("cada imagen enlazada responde 200 como PNG", async ({ page, request }) => {
    await page.goto("/");
    const rutas = await page.evaluate(() =>
      [
        document.querySelector('link[rel="icon"]')?.getAttribute("href"),
        document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute("href"),
        document.querySelector('meta[property="og:image"]')?.getAttribute("content"),
      ].map((href) =>
        href ? new URL(href, location.href).pathname + new URL(href, location.href).search : "",
      ),
    );
    for (const ruta of rutas) {
      expect(ruta).not.toBe("");
      const respuesta = await request.get(ruta);
      expect(respuesta.status(), ruta).toBe(200);
      expect(respuesta.headers()["content-type"], ruta).toContain("image/png");
    }
  });
});
