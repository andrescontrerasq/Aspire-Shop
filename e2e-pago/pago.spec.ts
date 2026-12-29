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
import { cambiarPedido, contarEnErp, pasarMinutos, sembrarPedido } from "../e2e/datos-pago";

// Pago del pedido web con el simulador (ERP: pago-web.md, sección 5.1).

const test = base.extend<{ cliente: ClienteDePrueba }>({
  cliente: async ({ page }, usar) => {
    // Una IP por prueba: el límite de ingresos es por IP y aquí cada prueba ingresa.
    const ip = `10.${randomInt(255)}.${randomInt(255)}.${randomInt(1, 255)}`;
    await page.setExtraHTTPHeaders({ "x-forwarded-for": ip });
    const cliente = await sembrarCliente("Ana Pago");
    await ingresarComo(page, cliente);
    await usar(cliente);
  },
});

const boton = (page: Page, name: string) => page.getByRole("button", { name });
const titulo = (page: Page, name: string) => page.getByRole("heading", { name });

async function pagar(page: Page, resultado: "aprobado" | "rechazado") {
  await boton(page, "Pagar").click();
  await expect(page.getByText("no se cobra nada")).toBeVisible();
  await boton(page, `Simular pago ${resultado}`).click();
}

test("del carrito al comprobante: reservar, pagar y carrito vacío", async ({ page, cliente }) => {
  const direccion = await sembrarDireccion(cliente.id, "Av. de Prueba 123");
  await conBase((db) =>
    db.execute(sql`update direcciones set ubigeo = '150116' where id = ${direccion}`),
  );
  await page.goto("/producto/EJ-ZAP-001?color=Negro&talla=40");
  await boton(page, "Agregar al carrito").click();
  await page.waitForURL(/\/carrito$/);
  await page.getByRole("link", { name: "Continuar con el pedido" }).click();
  await page.getByLabel("Número de documento").fill("40123456");
  await page.getByLabel(/Acepto que mis datos/).check();
  await boton(page, "Reservar mi pedido").click();
  await expect(page.getByText(/Pedido PW-\d{6} reservado/)).toBeVisible();

  await boton(page, "Pagar").click();
  await expect(page.getByText("S/ 199.90")).toBeVisible();
  await boton(page, "Simular pago aprobado").click();
  await expect(titulo(page, "Pago confirmado")).toBeVisible();
  await expect(page.getByText("Comprobante B004-00000001")).toBeVisible();
  await page.goto("/checkout");
  await expect(page.getByText("Tu carrito está vacío.")).toBeVisible();
});

test("rechazado: el pedido sigue reservado y el segundo intento paga", async ({
  page,
  cliente,
}) => {
  const numero = await sembrarPedido(cliente.id);
  await page.goto("/checkout");
  await pagar(page, "rechazado");
  await expect(page.getByText("El pago fue rechazado.")).toBeVisible();
  await expect(page.getByText(`Pedido ${numero} reservado`)).toBeVisible();
  await pagar(page, "aprobado");
  await expect(titulo(page, "Pago confirmado")).toBeVisible();
  expect(await contarEnErp(numero)).toEqual({ cobros: 1, formularios: 2 });
});

test("repetido: sin respuesta se reenvía la misma y se cobra una vez", async ({
  page,
  cliente,
}) => {
  // La tienda intenta dos veces sola: con dos caídas la clienta ve el aviso.
  const numero = await sembrarPedido(cliente.id, { caidasAlConfirmar: 2 });
  await page.goto("/checkout");
  await pagar(page, "aprobado");
  await expect(page.getByText("No pagues otra vez: vuelve a enviar")).toBeVisible();
  await expect(boton(page, "Pagar")).toHaveCount(0);
  await boton(page, "Reenviar confirmación").click();
  await expect(titulo(page, "Pago confirmado")).toBeVisible();
  expect(await contarEnErp(numero)).toEqual({ cobros: 1, formularios: 1 });
});

test("ya pagado en otra pestaña: no abre otro pago", async ({ page, cliente }) => {
  const numero = await sembrarPedido(cliente.id);
  await page.goto("/checkout");
  await cambiarPedido(numero, { estado: "pagado" });
  await boton(page, "Pagar").click();
  await expect(titulo(page, "Pago confirmado")).toBeVisible();
  expect(await contarEnErp(numero)).toEqual({ cobros: 0, formularios: 0 });
});

test("reserva vencida antes de pagar: avisa y vuelve al carrito", async ({ page, cliente }) => {
  const numero = await sembrarPedido(cliente.id);
  await page.goto("/checkout");
  await cambiarPedido(numero, { estado: "vencido" });
  await boton(page, "Pagar").click();
  await expect(page.getByText("La reserva venció.")).toBeVisible();
  await expect(boton(page, "Pagar")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Volver al carrito" })).toBeVisible();
});

test("vence con el pago abierto: sigue en proceso y no deja pagar otra vez", async ({
  page,
  cliente,
}) => {
  const numero = await sembrarPedido(cliente.id, { alPagar: "vencido" });
  await page.goto("/checkout");
  await pagar(page, "aprobado");
  await expect(titulo(page, "Estamos procesando tu pago")).toBeVisible();
  await page.goto("/checkout");
  await expect(page).toHaveURL(new RegExp(`/checkout/pedido/${numero}$`));
  await expect(boton(page, "Pagar")).toHaveCount(0);
  await expect(boton(page, "Cancelar pedido")).toHaveCount(0);
  // El ERP volvió a reservar y lo confirma.
  await cambiarPedido(numero, { estado: "pagado" });
  await expect(titulo(page, "Pago confirmado")).toBeVisible();
});

test("vence con el pago abierto y sin respuesta: no dice que no pagó y avisa antes de otro pedido", async ({
  page,
  cliente,
}) => {
  const numero = await sembrarPedido(cliente.id);
  await page.goto("/checkout");
  await boton(page, "Pagar").click();
  await expect(boton(page, "Simular pago aprobado")).toBeVisible();
  // Cerró la página y el ERP todavía no sabe de ningún cobro.
  await cambiarPedido(numero, { estado: "vencido" });
  await pasarMinutos(numero, 26);
  await page.goto("/checkout");
  await expect(page.getByText("Si ya pagaste, no pagues otra vez")).toBeVisible();
  await page.getByRole("link", { name: `Ver el pedido ${numero}` }).click();
  await expect(titulo(page, "La reserva venció")).toBeVisible();
  await expect(page.getByText("no pagues otra vez")).toBeVisible();
  await expect(page.getByText("No recibimos un pago")).toHaveCount(0);
});

test("pago tardío en revisión: lo dice y no esconde el segundo pedido", async ({
  page,
  context,
  cliente,
}) => {
  const primero = await sembrarPedido(cliente.id, { alPagar: "vencido" });
  await page.goto("/checkout");
  await boton(page, "Pagar").click();
  await expect(boton(page, "Simular pago aprobado")).toBeVisible();
  await pasarMinutos(primero, 26);
  await conBase((db) =>
    db.execute(sql`update pedidos_web set estado = 'vencido' where numero = ${primero}`),
  );
  const segundo = await sembrarPedido(cliente.id);

  await boton(page, "Simular pago aprobado").click();
  await expect(titulo(page, "Estamos procesando tu pago")).toBeVisible();
  await cambiarPedido(primero, { estado: "vencido", pago: "en_revision" });
  await page.reload();
  await expect(titulo(page, "Tu pago está en revisión")).toBeVisible();

  const otra = await context.newPage();
  await otra.goto("/checkout");
  await expect(otra.getByText(`Pedido ${segundo} reservado`)).toBeVisible();
  await expect(otra.getByRole("link", { name: `Ver el pedido ${primero}` })).toBeVisible();
});

test("cerró la página tras pagar: al volver ve la revisión y luego la devolución", async ({
  page,
  cliente,
}) => {
  const numero = await sembrarPedido(cliente.id);
  await page.goto("/checkout");
  await boton(page, "Pagar").click();
  await expect(boton(page, "Simular pago aprobado")).toBeVisible();
  // Solo la pasarela le avisó al ERP, que dejó el cobro «a revisar».
  await cambiarPedido(numero, { pago: "en_revision" });
  await page.goto("/checkout");
  await expect(page).toHaveURL(new RegExp(`/checkout/pedido/${numero}$`));
  await expect(titulo(page, "Tu pago está en revisión")).toBeVisible();
  await expect(page.getByText("te avisaremos por correo")).toBeVisible();

  await cambiarPedido(numero, { pago: "devuelto" });
  await page.reload();
  await expect(titulo(page, "Te devolvimos el dinero")).toBeVisible();
  await expect(page.getByText("hasta 15 días")).toBeVisible();
  await page.getByRole("link", { name: "Ir a pagar" }).click();
  await pagar(page, "aprobado");
  await expect(titulo(page, "Pago confirmado")).toBeVisible();
  await expect(page.getByText("También devolvimos otro pago")).toBeVisible();
});

test("RV-02: con un cobro que la tienda no conoce, «Pagar» no abre otro pago", async ({
  page,
  cliente,
}) => {
  const numero = await sembrarPedido(cliente.id);
  await page.goto("/checkout");
  await cambiarPedido(numero, { pago: "en_revision" });
  await boton(page, "Pagar").click();
  await expect(titulo(page, "Tu pago está en revisión")).toBeVisible();
  expect(await contarEnErp(numero)).toEqual({ cobros: 0, formularios: 0 });
});

test("el pago se atendió de otra forma: lo dice y no ofrece pagar", async ({ page, cliente }) => {
  const numero = await sembrarPedido(cliente.id, { estado: "vencido", pago: "atendido" });
  await page.goto(`/checkout/pedido/${numero}`);
  await expect(titulo(page, "Tu pago ya fue atendido")).toBeVisible();
  await expect(page.getByRole("link", { name: "Ir a pagar" })).toHaveCount(0);
});

test("pago tardío sin stock: el ERP cancela", async ({ page, cliente }) => {
  await sembrarPedido(cliente.id, { alPagar: "cancelado" });
  await page.goto("/checkout");
  await pagar(page, "aprobado");
  await expect(titulo(page, "No pudimos completar tu pedido")).toBeVisible();
});

test("una llave que no es del simulador no muestra el pago de prueba", async ({
  page,
  cliente,
}) => {
  await sembrarPedido(cliente.id, { llavePublica: "69876357:testpublickey_ejemplo" });
  await page.goto("/checkout");
  await boton(page, "Pagar").click();
  await expect(page.getByText("El pago en línea no está disponible ahora.")).toBeVisible();
  await expect(boton(page, "Simular pago aprobado")).toHaveCount(0);
});

test("el pedido de otra cuenta no se muestra", async ({ page, cliente }) => {
  expect(cliente.id).toBeTruthy();
  const otra = await sembrarCliente("Luis Ajeno");
  const numero = await sembrarPedido(otra.id, { estado: "pagado" });
  await page.goto(`/checkout/pedido/${numero}`);
  await expect(page.getByText("B004-00000001")).toHaveCount(0);
  await expect(page.getByText(numero)).toHaveCount(0);
});
