import { randomInt } from "node:crypto";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { CODIGO_E2E, compraDe, estaVinculada, sembrarFicha } from "../e2e/datos-compras";
import { ingresarComo, sembrarCliente, type ClienteDePrueba } from "../e2e/datos-cuentas";

// «Mis compras» (W8; mis-compras.md del ERP) contra el ERP falso. Va con las e2e del pago porque
// necesita un ERP que responda.

const boton = (page: Page, name: string) => page.getByRole("button", { name });
const alerta = (page: Page) => page.locator("main").getByRole("alert");
const principal = (page: Page) => page.locator("main");

async function entrar(page: Page): Promise<ClienteDePrueba> {
  const ip = `10.${randomInt(255)}.${randomInt(255)}.${randomInt(1, 255)}`;
  await page.setExtraHTTPHeaders({ "x-forwarded-for": ip });
  const cliente = await sembrarCliente("Ana Compras");
  await ingresarComo(page, cliente);
  await page.goto("/cuenta/compras");
  return cliente;
}

async function pedirCodigo(page: Page, dni: string) {
  await principal(page).getByLabel("Número de documento").fill(dni);
  await boton(page, "Enviarme un código").click();
}

async function vincular(page: Page, dni: string) {
  await pedirCodigo(page, dni);
  await page.getByLabel("Código de 6 dígitos").fill(CODIGO_E2E);
  await boton(page, "Ver mis compras").click();
  await expect(page.getByText("Dejar de ver mis compras aquí")).toBeVisible();
}

async function otraPersona(browser: Browser) {
  const contexto = await browser.newContext();
  const page = await contexto.newPage();
  await entrar(page);
  return { page, cerrar: () => contexto.close() };
}

test("sin sesión manda a ingresar", async ({ page }) => {
  await page.goto("/cuenta/compras");
  await expect(page).toHaveURL(/\/cuenta\/ingresar$/);
});

test("del documento al historial: código errado, correcto y detalle", async ({ page }) => {
  const dni = await sembrarFicha({
    compras: [
      compraDe("Zapatilla Running", {
        notas_credito: [
          {
            numero: "BC01-00000003",
            fecha: "2026-12-22T15:00:00.000Z",
            monto: "289.90",
            lineas: [
              {
                producto: "Zapatilla Running",
                talla: "40",
                color: "Negro",
                cantidad: 1,
                total: "289.90",
              },
            ],
          },
        ],
      }),
      compraDe("Polo Training", {
        canal: "web",
        pedido: "PW-000007",
        estado: "anulado",
        comprobante: { tipo: "factura", numero: "F004-00000009" },
      }),
    ],
  });
  await entrar(page);
  await pedirCodigo(page, "123");
  await expect(alerta(page)).toContainText("no es válido");
  await pedirCodigo(page, dni);
  await expect(page.getByText("Enviamos un código a a**@x.pe")).toBeVisible();

  await page.getByLabel("Código de 6 dígitos").fill("999999");
  await boton(page, "Ver mis compras").click();
  await expect(alerta(page)).toContainText("El código no es correcto");
  await page.getByLabel("Código de 6 dígitos").fill("012 345");
  await boton(page, "Ver mis compras").click();

  await expect(page.getByText("Listo: aquí están las compras")).toBeInViewport();
  // Las 03:00 UTC del 20 son todavía el 19 en Lima.
  await expect(page.getByRole("heading", { name: "19 de diciembre de 2026" })).toHaveCount(2);
  await expect(page.getByText("Boleta B001-00000245")).toBeVisible();
  await expect(page.getByText("Devolución del 22 de diciembre de 2026")).toBeVisible();
  await expect(page.getByText("Nota de crédito BC01-00000003")).toBeVisible();
  await expect(page.getByText("Tienda web · Pedido PW-000007")).toBeVisible();
  await expect(page.getByText("Compra anulada")).toBeVisible();
  await expect(page.getByText("Talla 40 · Negro").first()).toBeVisible();

  // Nada se sale del ancho, también en móvil.
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra).toBeLessThanOrEqual(0);
});

test("un documento sin correo o que no es cliente recibe el mismo mensaje", async ({ page }) => {
  const sinCorreo = await sembrarFicha({ correo: null });
  await entrar(page);
  const mensajes: string[] = [];
  for (const dni of [sinCorreo, "00000001"]) {
    await page.goto("/cuenta/compras");
    await pedirCodigo(page, dni);
    await expect(alerta(page)).toContainText("No pudimos enviar un código para ese documento");
    await expect(page.getByLabel("Código de 6 dígitos")).toHaveCount(0);
    mensajes.push(await alerta(page).innerText());
  }
  expect(mensajes[0]).toBe(mensajes[1]);
});

test("nadie ve compras ajenas y el vínculo pasa a quien verifica después", async ({
  page,
  browser,
}) => {
  const dniAna = await sembrarFicha({ compras: [compraDe("Zapatilla de Ana")] });
  const dniRosa = await sembrarFicha({ compras: [compraDe("Pelota de Rosa")] });
  await entrar(page);
  await vincular(page, dniAna);
  const rosa = await otraPersona(browser);
  await vincular(rosa.page, dniRosa);

  await expect(page.getByText("Zapatilla de Ana")).toBeVisible();
  await expect(page.getByText("Pelota de Rosa")).toHaveCount(0);
  await expect(rosa.page.getByText("Pelota de Rosa")).toBeVisible();
  await expect(rosa.page.getByText("Zapatilla de Ana")).toHaveCount(0);

  const tercera = await otraPersona(browser);
  await vincular(tercera.page, dniAna);
  await expect(tercera.page.getByText("Zapatilla de Ana")).toBeVisible();
  await page.reload();
  await expect(boton(page, "Enviarme un código")).toBeVisible();
  await expect(page.getByText("Zapatilla de Ana")).toHaveCount(0);
  await rosa.cerrar();
  await tercera.cerrar();
});

test("más de 20 compras se ven por páginas y un cursor inventado no rompe", async ({ page }) => {
  const dni = await sembrarFicha({
    compras: Array.from({ length: 21 }, (_, i) =>
      compraDe(`Producto ${i + 1}.`, {
        comprobante: { tipo: "boleta", numero: `B001-${String(i + 1).padStart(8, "0")}` },
      }),
    ),
  });
  await entrar(page);
  await vincular(page, dni);
  await expect(page.getByText("Producto 20.")).toBeVisible();
  await expect(page.getByText("Producto 21.")).toHaveCount(0);
  await page.getByRole("link", { name: "Compras anteriores" }).click();
  await expect(page.getByText("Producto 21.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Compras anteriores" })).toHaveCount(0);
  await page.getByRole("link", { name: "Más recientes" }).click();
  await expect(page.getByText("Producto 1.", { exact: true })).toBeVisible();
  await page.goto("/cuenta/compras?cursor=inventado");
  await expect(page.getByText("Producto 1.", { exact: true })).toBeVisible();
});

test("«Ya tengo un código» tras recargar, y dejar de ver las compras", async ({ page }) => {
  const dni = await sembrarFicha();
  await entrar(page);
  await pedirCodigo(page, dni);
  await expect(page.getByText("Enviamos un código")).toBeVisible();
  await page.goto("/cuenta/compras");
  await page.getByRole("link", { name: "Ya tengo un código" }).click();
  await page.getByLabel("Código de 6 dígitos").fill(CODIGO_E2E);
  await boton(page, "Ver mis compras").click();
  await expect(page.getByText("Todavía no hay compras con tu documento.")).toBeVisible();

  await page.getByText("Dejar de ver mis compras aquí").click();
  await boton(page, "Sí, dejar de verlas").click();
  await expect(boton(page, "Enviarme un código")).toBeVisible();
  expect(await estaVinculada(dni)).toBe(false);
});

test("con el ERP caído avisa y no pide el documento otra vez", async ({ page }) => {
  const dni = await sembrarFicha();
  await entrar(page);
  await vincular(page, dni);
  await sembrarFicha({ caido: true }, dni);
  await page.reload();
  await expect(alerta(page)).toContainText("No pudimos consultar tus compras");
  await expect(boton(page, "Enviarme un código")).toHaveCount(0);
});

test("al eliminar la cuenta se quita el vínculo en el ERP", async ({ page }) => {
  const dni = await sembrarFicha({ compras: [compraDe("Medias")] });
  const cliente = await entrar(page);
  await vincular(page, dni);
  expect(await estaVinculada(dni)).toBe(true);
  await page.goto("/cuenta/eliminar");
  await page.getByLabel("Tu contraseña").fill(cliente.contrasena);
  await boton(page, "Eliminar mi cuenta").click();
  await page.waitForURL(/\/cuenta\/eliminada$/);
  await expect.poll(() => estaVinculada(dni)).toBe(false);
});
