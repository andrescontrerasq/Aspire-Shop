import { randomInt } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { CODIGO_E2E } from "./datos-compras";
import { ingresarComo, sembrarCliente, type ClienteDePrueba } from "./datos-cuentas";

// Pasos comunes de las e2e que necesitan una cuenta vinculada en el ERP falso.

/** Una cuenta nueva con sesión. Una IP por prueba: el límite de ingresos es por IP. */
export async function entrarConCuentaNueva(page: Page, nombre: string): Promise<ClienteDePrueba> {
  const ip = `10.${randomInt(255)}.${randomInt(255)}.${randomInt(1, 255)}`;
  await page.setExtraHTTPHeaders({ "x-forwarded-for": ip });
  const cliente = await sembrarCliente(nombre);
  await ingresarComo(page, cliente);
  return cliente;
}

/** Desde `/cuenta/compras`: pide el código para ese documento y lo confirma. */
export async function vincular(page: Page, dni: string): Promise<void> {
  await page.locator("main").getByLabel("Número de documento").fill(dni);
  await page.getByRole("button", { name: "Enviarme un código" }).click();
  await page.getByLabel("Código de 6 dígitos").fill(CODIGO_E2E);
  await page.getByRole("button", { name: "Ver mis compras" }).click();
  await expect(page.getByText("Dejar de ver mis compras aquí")).toBeVisible();
}
