import { expect, test } from "@playwright/test";

test.describe("portada", () => {
  test("muestra la marca y el mensaje principal en español de Perú", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "es-PE");
    await expect(page).toHaveTitle(/Aspire/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Desafía");
    await expect(page.getByRole("banner").getByRole("img", { name: "Aspire" })).toBeVisible();
  });

  test("envía las cabeceras de seguridad con CSP por nonce", async ({ request }) => {
    const respuesta = await request.get("/");
    const cabeceras = respuesta.headers();
    const csp = cabeceras["content-security-policy"] ?? "";
    expect(csp).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(cabeceras["x-frame-options"]).toBe("DENY");
    expect(cabeceras["x-content-type-options"]).toBe("nosniff");
    expect(cabeceras["strict-transport-security"]).toContain("max-age=63072000");
    expect(cabeceras["x-powered-by"]).toBeUndefined();
  });

  test("el nonce cambia en cada solicitud", async ({ request }) => {
    const nonce = async () =>
      /'nonce-([^']+)'/.exec(
        (await request.get("/")).headers()["content-security-policy"] ?? "",
      )?.[1];
    expect(await nonce()).not.toBe(await nonce());
  });

  test("la página carga sin violaciones de la CSP", async ({ page }) => {
    const violaciones: string[] = [];
    page.on("console", (mensaje) => {
      if (/Content Security Policy/i.test(mensaje.text())) violaciones.push(mensaje.text());
    });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    expect(violaciones).toEqual([]);
  });

  test("fuera de producción no se deja indexar", async ({ page, request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toMatch(/Disallow: \/\s*$/m);
    await page.goto("/");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  // Solo en escritorio (ver `grepInvert` del proyecto móvil en playwright.config.ts).
  test("el enlace para saltar al contenido funciona con teclado @escritorio", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Ir al contenido" })).toBeFocused();
  });
});
