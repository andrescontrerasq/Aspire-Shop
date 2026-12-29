import { randomInt } from "node:crypto";
import { expect, test as base, type Page } from "@playwright/test";
import { ingresarComo, sembrarCliente, type ClienteDePrueba } from "../e2e/datos-cuentas";
import { cambiarPedido, pedidosCreados, TIENDAS } from "../e2e/datos-pago";

// Recojo en tienda (ERP: recojo-tienda.md). La clienta de estas pruebas no tiene direcciones.

const test = base.extend<{ cliente: ClienteDePrueba }>({
  cliente: async ({ page }, usar) => {
    const ip = `10.${randomInt(255)}.${randomInt(255)}.${randomInt(1, 255)}`;
    await page.setExtraHTTPHeaders({ "x-forwarded-for": ip });
    const cliente = await sembrarCliente("Ana Recojo");
    await ingresarComo(page, cliente);
    await usar(cliente);
  },
});

const boton = (page: Page, name: string) => page.getByRole("button", { name });
const titulo = (page: Page, name: string) => page.getByRole("heading", { name });
const enlace = (page: Page, name: string | RegExp) => page.getByRole("link", { name });
const elegir = (page: Page, { nombre }: { nombre: string }) =>
  enlace(page, new RegExp(nombre)).click();

async function agregar(page: Page) {
  await page.goto("/producto/EJ-ZAP-001?color=Negro&talla=40");
  await boton(page, "Agregar al carrito").click();
  await page.waitForURL(/\/carrito$/);
}

async function reservar(page: Page, celular: string) {
  await page.getByLabel("Número de documento").fill("40123456");
  await page.getByLabel("Celular").fill(celular);
  await page.getByLabel(/Acepto que mis datos/).check();
  await boton(page, "Reservar mi pedido").click();
}

test("del carrito a la entrega: elige recojo, tienda, paga y ve dónde recoger", async ({
  page,
  cliente,
}) => {
  await agregar(page);
  await page.getByLabel("¿Dónde lo recibes?").selectOption("recojo");
  await boton(page, "Calcular").click();
  await enlace(page, "Continuar con el pedido").click();

  // Entra en recojo, sin ninguna tienda marcada y sin pedirle una dirección.
  await expect(enlace(page, "Recojo en tienda")).toHaveAttribute("aria-current", "true");
  await expect(page.getByText("Elige la tienda donde lo recogerás.")).toBeVisible();
  await expect(boton(page, "Reservar mi pedido")).toHaveCount(0);
  await expect(page.getByText("No tiene todo tu pedido")).toHaveCount(1);
  await expect(enlace(page, new RegExp(TIENDAS.sinTodo.nombre))).toHaveCount(0);
  await expect(page.getByText("Av. de Prueba 100, Miraflores")).toBeVisible();

  await elegir(page, TIENDAS.completa);
  await expect(page.getByText("Recoges aquí")).toBeVisible();
  await expect(page.getByText("El recojo en tienda sale con boleta.")).toBeVisible();
  await expect(page.getByLabel("Comprobante")).toHaveCount(0);
  await reservar(page, "12345");
  await expect(page.locator("#telefono-error")).toHaveText(
    "Escribe un celular peruano de 9 dígitos.",
  );
  await expect(page.getByLabel("Número de documento")).toHaveValue("40123456");
  await reservar(page, "987654321");
  await expect(page.getByText(/Pedido PW-\d{6} reservado/)).toBeVisible();
  expect(await pedidosCreados(cliente.id)).toBe(1);

  await boton(page, "Pagar").click();
  await boton(page, "Simular pago aprobado").click();
  await expect(titulo(page, "Pago confirmado")).toBeVisible();
  await expect(page.getByText("lo guardamos 7 días")).toBeVisible();
  const donde = page.getByRole("region", { name: "Dónde recogerlo" });
  await expect(donde).toContainText(TIENDAS.completa.nombre);
  await expect(donde).toContainText("Lun a sáb de 10:00 a 20:00");

  // La tienda lo entrega.
  await cambiarPedido(/PW-\d{6}/.exec(page.url())![0], { estado: "despachado" });
  await page.reload();
  await expect(titulo(page, "Pedido entregado")).toBeVisible();
});

for (const [caso, tienda, texto] of [
  ["se agota", TIENDAS.seAgota, "Mira abajo qué opciones te quedan."],
  ["se desactiva", TIENDAS.seDesactiva, "Esa tienda no puede recibir tu pedido ahora."],
] as const) {
  test(`la tienda ${caso} antes de confirmar: ofrece otra y conserva lo escrito`, async ({
    page,
    cliente,
  }) => {
    await agregar(page);
    await page.goto("/checkout?entrega=recojo");
    await elegir(page, tienda);
    await reservar(page, "987654321");
    const aviso = page.getByRole("alert").filter({ hasText: texto });
    await expect(aviso).toBeVisible();
    expect(await pedidosCreados(cliente.id)).toBe(0);

    await elegir(page, TIENDAS.completa);
    await expect(page.getByText("Recoges aquí")).toBeVisible();
    await expect(aviso).toHaveCount(0);
    await expect(page.getByLabel("Número de documento")).toHaveValue("40123456");
    await expect(page.getByLabel("Celular")).toHaveValue("987654321");
    await page.getByLabel(/Acepto que mis datos/).check();
    await boton(page, "Reservar mi pedido").click();
    await expect(page.getByText(/Pedido PW-\d{6} reservado/)).toBeVisible();
    expect(await pedidosCreados(cliente.id)).toBe(1);
  });
}

test("una tienda inventada en la dirección no se puede elegir", async ({ page, cliente }) => {
  expect(cliente.id).toBeTruthy();
  await agregar(page);
  await page.goto("/checkout?entrega=recojo&tienda=0197a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a99");
  await expect(page.getByText("Esa tienda no tiene todo tu pedido.")).toBeVisible();
  await expect(boton(page, "Reservar mi pedido")).toHaveCount(0);
});

test("envío a domicilio sin direcciones: dice qué falta", async ({ page, cliente }) => {
  expect(cliente.id).toBeTruthy();
  await agregar(page);
  await page.goto("/checkout?entrega=despacho");
  await expect(page.getByText("Necesitas una dirección con su distrito")).toBeVisible();
  await expect(enlace(page, "Ir a mis direcciones")).toBeVisible();
  await expect(boton(page, "Reservar mi pedido")).toHaveCount(0);
});
