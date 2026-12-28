import { expect, test, type Page } from "@playwright/test";
import { CODIGO_E2E, estaVinculada, sembrarFicha, SIN_PUNTOS } from "../e2e/datos-compras";
import {
  contarEnErp,
  puntosReservados,
  sembrarPedido,
  type ControlPedido,
} from "../e2e/datos-pago";
import { entrarConCuentaNueva, vincular } from "../e2e/vincular";

// Usar puntos en el pedido antes de pagar (W9; puntos.md del ERP, sección 10) contra el ERP falso.

const boton = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const alerta = (page: Page) => page.locator("main").getByRole("alert");
const resumen = (page: Page) => page.locator("summary", { hasText: "Usar mis puntos" });

/** Pedido de S/ 110.00 y 300 puntos (S/ 6.00). */
async function conPedido(page: Page, cambios: Partial<ControlPedido> = {}) {
  const dni = await sembrarFicha({ puntos: { ...SIN_PUNTOS, inscrito: "si", disponible: 300 } });
  const cliente = await entrarConCuentaNueva(page, "Ana Canje");
  await page.goto("/cuenta/compras");
  await vincular(page, dni);
  const numero = await sembrarPedido(cliente.id, { total: "110.00", ...cambios });
  await page.goto("/checkout");
  return { dni, numero };
}

async function pedirCodigo(page: Page, puntos: string) {
  await page.getByLabel("Puntos que quieres usar").fill(puntos);
  await page.getByRole("button", { name: /^Enviar/ }).click();
}

async function aplicar(page: Page, puntos = "250") {
  await resumen(page).click();
  await pedirCodigo(page, puntos);
  await expect(page.getByText("Enviamos un código a a**@x.pe")).toBeVisible();
  await page.getByLabel("Código de 6 dígitos").fill(CODIGO_E2E);
  await boton(page, "Usar mis puntos").click();
}

test("PT-45: usa 250 puntos, el total baja y se paga ese monto", async ({ page }) => {
  const { numero } = await conPedido(page);
  await resumen(page).click();
  await pedirCodigo(page, "250");
  await expect(page.getByText("250 puntos (S/ 5.00 de descuento)")).toBeVisible();
  await page.getByLabel("Código de 6 dígitos").fill("999999");
  await boton(page, "Usar mis puntos").click();
  await expect(alerta(page)).toBeVisible();
  expect(await puntosReservados(numero)).toBe(0);
  await page.getByLabel("Código de 6 dígitos").fill(CODIGO_E2E);
  await boton(page, "Usar mis puntos").click();
  await expect(page.getByText("Total a pagar: S/ 105.00")).toBeVisible();

  // Al recargar sigue ahí.
  await page.reload();
  await expect(page.getByText("Total a pagar: S/ 105.00")).toBeVisible();
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra).toBeLessThanOrEqual(0);

  await boton(page, "Pagar").click();
  await expect(page.getByText("Total del pedido: S/ 105.00")).toBeVisible();
  await expect(boton(page, "No usar mis puntos")).toHaveCount(0);
  await boton(page, "Simular pago aprobado").click();
  await expect(page.getByRole("heading", { name: "Pago confirmado" })).toBeVisible();
  expect(await contarEnErp(numero)).toEqual({ cobros: 1, formularios: 1 });
});

test("quitar los puntos vuelve al total del pedido", async ({ page }) => {
  const { numero } = await conPedido(page);
  await aplicar(page);
  await boton(page, "No usar mis puntos").click();
  await expect(resumen(page)).toBeVisible();
  expect(await puntosReservados(numero)).toBe(0);
  await boton(page, "Pagar").click();
  await expect(page.getByText("Total del pedido: S/ 110.00")).toBeVisible();
});

test("saldo insuficiente, muy pocos puntos y texto que no es un número", async ({ page }) => {
  await conPedido(page);
  await resumen(page).click();
  for (const [puntos, motivo] of [
    ["305", "puntos_saldo_insuficiente"],
    ["50", "puntos_minimo"],
  ] as const) {
    await pedirCodigo(page, puntos);
    await expect(alerta(page)).toContainText(motivo);
  }
  await pedirCodigo(page, "abc");
  await expect(alerta(page)).toContainText("Escribe cuántos puntos quieres usar.");
  await expect(page.getByLabel("Código de 6 dígitos")).toHaveCount(0);
});

test("con el pago abierto en otra pestaña no se cambian los puntos", async ({ page, context }) => {
  const { numero } = await conPedido(page);
  await resumen(page).click();
  await pedirCodigo(page, "250");
  await expect(page.getByText("Enviamos un código")).toBeVisible();

  const otra = await context.newPage();
  await otra.goto("/checkout");
  await boton(otra, "Pagar").click();
  await expect(otra.getByText("Total del pedido: S/ 110.00")).toBeVisible();
  await expect(resumen(otra)).toHaveCount(0);

  await page.getByLabel("Código de 6 dígitos").fill(CODIGO_E2E);
  await boton(page, "Usar mis puntos").click();
  await expect(alerta(page)).toContainText("Ya abriste el pago de este pedido");
  expect(await puntosReservados(numero)).toBe(0);

  await boton(otra, "Simular pago aprobado").click();
  await expect(otra.getByRole("heading", { name: "Pago confirmado" })).toBeVisible();
});

test("si se pierde la respuesta, suelta los puntos y se puede empezar otra vez", async ({
  page,
}) => {
  const { numero } = await conPedido(page, { caidasAlCanjear: 1 });
  await aplicar(page);
  await expect(alerta(page)).toContainText("no los usamos");
  expect(await puntosReservados(numero)).toBe(0);
  await boton(page, "Enviar otro código").click();
  await page.getByLabel("Código de 6 dígitos").fill(CODIGO_E2E);
  await boton(page, "Usar mis puntos").click();
  await expect(page.getByText("Total a pagar: S/ 105.00")).toBeVisible();
});

test("dejar de ver las compras suelta primero los puntos del pedido", async ({ page }) => {
  const { dni, numero } = await conPedido(page);
  await aplicar(page);
  await expect(page.getByText("Total a pagar: S/ 105.00")).toBeVisible();
  await page.goto("/cuenta/compras");
  await page.getByText("Dejar de ver mis compras aquí").click();
  await boton(page, "Sí, dejar de verlas").click();
  await expect(boton(page, "Enviarme un código")).toBeVisible();
  expect(await puntosReservados(numero)).toBe(0);
  expect(await estaVinculada(dni)).toBe(false);

  await page.goto("/checkout");
  await expect(page.getByRole("link", { name: "Vincula tus compras" })).toBeVisible();
  await expect(boton(page, "Pagar")).toBeVisible();
});

test("con el pago abierto no se quita el vínculo de un pedido con puntos", async ({ page }) => {
  const { dni, numero } = await conPedido(page);
  await aplicar(page);
  await expect(page.getByText("Total a pagar: S/ 105.00")).toBeVisible();
  await boton(page, "Pagar").click();
  await expect(page.getByText("Total del pedido: S/ 105.00")).toBeVisible();
  await page.goto("/cuenta/compras");
  await page.getByText("Dejar de ver mis compras aquí").click();
  await boton(page, "Sí, dejar de verlas").click();
  await expect(alerta(page)).toContainText("Tienes un pedido sin pagar que usa tus puntos");
  expect(await estaVinculada(dni)).toBe(true);
  expect(await puntosReservados(numero)).toBe(250);
});
