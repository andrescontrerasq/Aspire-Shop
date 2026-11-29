import { expect, test } from "@playwright/test";

// ADR 0006: todo el HTML se renderiza por solicitud con el nonce de la CSP. Si una página
// queda estática por accidente, sus scripts salen sin nonce y el navegador los bloquea.
// Esta prueba lo detecta antes que el cliente.

const RUTAS = ["/", "/ruta-que-no-existe"];

for (const ruta of RUTAS) {
  test(`todos los scripts de ${ruta} llevan el nonce de la cabecera`, async ({ request }) => {
    const respuesta = await request.get(ruta);
    const csp = respuesta.headers()["content-security-policy"] ?? "";
    const nonce = /'nonce-([^']+)'/.exec(csp)?.[1];
    expect(nonce, "la respuesta trae CSP con nonce").toBeTruthy();

    const html = await respuesta.text();
    const scripts = html.match(/<script\b[^>]*>/g) ?? [];
    expect(scripts.length).toBeGreaterThan(0);

    const sinNonce = scripts.filter((etiqueta) => !etiqueta.includes(`nonce="${nonce}"`));
    expect(sinNonce).toEqual([]);
  });
}

test("el HTML no se cachea en la CDN", async ({ request }) => {
  const cacheControl = (await request.get("/")).headers()["cache-control"] ?? "";
  expect(cacheControl).toMatch(/no-store|private|no-cache/);
});
