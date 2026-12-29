import { randomInt } from "node:crypto";
import { expect, test as base, type Page } from "@playwright/test";
import { sql } from "drizzle-orm";
import {
  conBase,
  ingresarComo,
  sembrarCliente,
  sembrarDireccion,
  type ClienteDePrueba,
} from "../e2e/datos-cuentas";
import { modoDelErp, pedidosCreados, sembrarPedido } from "../e2e/datos-pago";

// El ERP se cae, se cuelga o pierde la respuesta en cada paso de la compra (W10). El modo del ERP
// falso vale para todas las pruebas a la vez: van al final y de a una (proyecto `fallos`).

const test = base.extend<{ cliente: ClienteDePrueba }>({
  cliente: async ({ page }, usar) => {
    const ip = `10.${randomInt(255)}.${randomInt(255)}.${randomInt(1, 255)}`;
    await page.setExtraHTTPHeaders({ "x-forwarded-for": ip });
    const cliente = await sembrarCliente("Ana Fallos");
    await ingresarComo(page, cliente);
    await usar(cliente);
  },
});
test.afterEach(() => modoDelErp("normal"));

const boton = (page: Page, name: string) => page.getByRole("button", { name });
const agregar = async (page: Page) => {
  await page.goto("/producto/EJ-ZAP-001?color=Negro&talla=40");
  await boton(page, "Agregar al carrito").click();
  await page.waitForURL(/\/carrito$/);
};
const reservar = async (page: Page) => {
  await page.getByLabel("Número de documento").fill("40123456");
  await page.getByLabel(/Acepto que mis datos/).check();
  await boton(page, "Reservar mi pedido").click();
};

test("reservar: si se pierde la respuesta, lo dice y no se crea dos veces", async ({
  page,
  cliente,
}) => {
  const direccion = await sembrarDireccion(cliente.id, "Av. de Prueba 123");
  await conBase((db) =>
    db.execute(sql`update direcciones set ubigeo = '150116' where id = ${direccion}`),
  );
  await agregar(page);
  await page.goto("/checkout");
  await modoDelErp("pierde_respuesta");
  await reservar(page);
  await expect(page.getByText("No sabemos si llegó tu pedido.")).toBeVisible({ timeout: 40_000 });

  await modoDelErp("normal");
  await boton(page, "Volver a intentar").click();
  await expect(page.getByLabel("Número de documento")).toHaveValue("40123456");
  await reservar(page);
  await expect(page.getByText(/Pedido PW-\d{6} reservado/)).toBeVisible();
  expect(await pedidosCreados(cliente.id)).toBe(1);
});

test("pagar: sin ERP avisa, deja el pedido reservado y luego se puede pagar", async ({
  page,
  cliente,
}) => {
  const numero = await sembrarPedido(cliente.id);
  await page.goto("/checkout");
  await modoDelErp("apagado");
  await boton(page, "Pagar").click();
  await expect(page.getByText("No pudimos abrir el pago.")).toBeVisible();
  await boton(page, "Cancelar pedido").click();
  await expect(page.getByText("No pudimos cancelar ahora.")).toBeVisible();
  await modoDelErp("normal");
  await page.reload();
  await expect(page.getByText(`Pedido ${numero} reservado`)).toBeVisible();
  await boton(page, "Pagar").click();
  await expect(boton(page, "Simular pago aprobado")).toBeVisible();
});

test("pago enviado con el ERP apagado: no deja pagar otra vez y se recupera", async ({
  page,
  cliente,
}) => {
  const numero = await sembrarPedido(cliente.id);
  await page.goto("/checkout");
  await boton(page, "Pagar").click();
  await expect(boton(page, "Simular pago aprobado")).toBeVisible();
  await modoDelErp("apagado");
  await boton(page, "Simular pago aprobado").click();
  await expect(page.getByText("No pagues otra vez: vuelve a enviar")).toBeVisible();
  await expect(boton(page, "Pagar")).toHaveCount(0);
  await modoDelErp("normal");
  await boton(page, "Reenviar confirmación").click();
  await expect(page.getByRole("heading", { name: "Pago confirmado" })).toBeVisible();

  await modoDelErp("apagado");
  await page.goto(`/checkout/pedido/${numero}`);
  await expect(page.getByText("No pudimos consultar tu pedido")).toBeVisible();
  await expect(page.getByText("no pagues otra vez")).toBeVisible();
  await modoDelErp("normal");
  await expect(page.getByRole("heading", { name: "Pago confirmado" })).toBeVisible();
});

// Va al final: deja en pausa las consultas del carrito.
test("carrito: con el ERP colgado deja de esperarlo y lo dice", async ({ page, cliente }) => {
  expect(cliente.id).toBeTruthy();
  await agregar(page);
  await page.getByLabel("Código de cupón").fill("VERANO10");
  await boton(page, "Aplicar").click();
  await expect(boton(page, "Quitar cupón")).toBeVisible();
  await modoDelErp("colgado");
  for (let i = 0; i < 3; i++) await page.goto("/carrito");
  const inicio = Date.now();
  await page.goto("/carrito");
  expect(Date.now() - inicio).toBeLessThan(3_500);
  await expect(page.getByText("No pudimos revisar tu cupón ahora.")).toBeVisible();
  await expect(page.getByLabel("Código de cupón")).toHaveValue("VERANO10");
});

test("recojo con el ERP caído: lo dice y al volver se puede elegir tienda", async ({
  page,
  cliente,
}) => {
  expect(cliente.id).toBeTruthy();
  await agregar(page);
  await modoDelErp("apagado");
  await page.goto("/checkout?entrega=recojo");
  await expect(boton(page, "Volver a intentar")).toBeVisible({ timeout: 40_000 });
  await expect(boton(page, "Reservar mi pedido")).toHaveCount(0);

  await modoDelErp("normal");
  await boton(page, "Volver a intentar").click();
  await expect(page.getByText("Elige la tienda donde lo recogerás.")).toBeVisible();
  await expect(page.getByRole("link", { name: /Recoger aquí/ }).first()).toBeVisible();
});
