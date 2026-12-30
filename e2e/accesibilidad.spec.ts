import { expect, test, type Page } from "@playwright/test";

// Comprobaciones de accesibilidad que no necesitan una librería: estructura de encabezados,
// semántica de listas, nombres de los campos y foco con teclado. Lighthouse cubre el resto.

const RUTAS = [
  "/",
  "/productos",
  "/mujer",
  "/producto/EJ-ZAP-001",
  "/buscar?q=polo",
  "/buscar?q=zzzz",
  "/carrito",
  "/favoritos",
  "/libro-de-reclamaciones",
  "/privacidad",
  "/terminos-y-condiciones",
  "/ayuda/envios",
  "/ayuda/cambios",
  "/ayuda/tallas",
  "/tiendas",
  "/cuenta/ingresar",
  "/cuenta/registrarse",
  "/cuenta/olvide-mi-contrasena",
  "/esto-no-existe",
];

// Con la pantalla de carga, justo al cargar pueden convivir el esqueleto y la página real: se
// espera a que el esqueleto salga antes de medir.
async function abrir(page: Page, ruta: string) {
  await page.goto(ruta);
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
}

test.describe("accesibilidad", () => {
  for (const ruta of RUTAS) {
    test(`${ruta}: un solo h1 y los encabezados no saltan niveles`, async ({ page }) => {
      await abrir(page, ruta);
      const niveles = await page.evaluate(() =>
        [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].map((h) => Number(h.tagName[1])),
      );
      expect(niveles.filter((n) => n === 1)).toHaveLength(1);
      niveles.forEach((nivel, i) => {
        if (i > 0)
          expect(
            nivel - niveles[i - 1]!,
            `${ruta}: h${niveles[i - 1]} → h${nivel}`,
          ).toBeLessThanOrEqual(1);
      });
    });

    test(`${ruta}: las listas solo tienen elementos de lista y todo campo tiene nombre`, async ({
      page,
    }) => {
      await abrir(page, ruta);
      const problemas = await page.evaluate(() => {
        const malos: string[] = [];
        for (const lista of document.querySelectorAll("ul,ol")) {
          if (lista.getAttribute("role"))
            malos.push(`lista con role=${lista.getAttribute("role")}`);
          for (const hijo of lista.children) {
            if (!["LI", "SCRIPT", "TEMPLATE"].includes(hijo.tagName))
              malos.push(`<${hijo.tagName}> dentro de una lista`);
          }
        }
        for (const campo of document.querySelectorAll("input:not([type=hidden]),select,textarea")) {
          const el = campo as HTMLInputElement;
          const conNombre =
            el.getAttribute("aria-label") ||
            el.getAttribute("aria-labelledby") ||
            (el.labels && el.labels.length > 0) ||
            el.getAttribute("title");
          if (!conNombre) malos.push(`campo sin nombre: ${el.name || el.type}`);
        }
        return malos;
      });
      expect(problemas).toEqual([]);
    });
  }

  test("el primer Tab llega al enlace «Ir al contenido» y se ve", async ({ page }) => {
    await abrir(page, "/productos");
    await page.keyboard.press("Tab");
    const salto = page.getByRole("link", { name: "Ir al contenido" });
    await expect(salto).toBeFocused();
    // Dentro de la pantalla (se mide la caja: el observador de Playwright da 0 en móvil con el
    // enlace a la vista).
    const caja = await salto.boundingBox();
    const ancho = page.viewportSize()?.width ?? 0;
    expect(caja && caja.x >= 0 && caja.y >= 0 && caja.x + caja.width <= ancho).toBe(true);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#contenido$/);
  });

  test("los enlaces y botones con foco muestran contorno visible", async ({ page }) => {
    await abrir(page, "/");
    const sinContorno: string[] = [];
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return null;
        // El contorno puede estar en el propio elemento o en su contenedor (:focus-within).
        const conContorno = (nodo: Element) => {
          const estilo = getComputedStyle(nodo);
          return (
            estilo.outlineStyle !== "none" && Number(estilo.outlineWidth.replace("px", "")) > 0
          );
        };
        const visible = [el, el.parentElement, el.parentElement?.parentElement].some(
          (nodo) => nodo && conContorno(nodo),
        );
        return {
          visible,
          texto: (el.getAttribute("aria-label") || el.textContent || el.tagName)
            .trim()
            .slice(0, 30),
        };
      });
      if (info && !info.visible) sinContorno.push(info.texto);
    }
    expect(sinContorno).toEqual([]);
  });

  test("las imágenes tienen texto alternativo (decorativas, alt vacío)", async ({ page }) => {
    for (const ruta of ["/", "/producto/EJ-ZAP-001"]) {
      await abrir(page, ruta);
      const sinAlt = await page.evaluate(
        () => [...document.querySelectorAll("img")].filter((i) => !i.hasAttribute("alt")).length,
      );
      expect(sinAlt, ruta).toBe(0);
    }
  });
});
