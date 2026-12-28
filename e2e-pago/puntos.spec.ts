import { expect, test, type Page } from "@playwright/test";
import { sembrarFicha, SIN_PUNTOS } from "../e2e/datos-compras";
import { entrarConCuentaNueva, vincular } from "../e2e/vincular";

// «Mis puntos» (W9; puntos.md del ERP, sección 10) contra el ERP falso.

const boton = (page: Page, name: string) => page.getByRole("button", { name });
const alerta = (page: Page) => page.locator("main").getByRole("alert");

async function entrarVinculada(page: Page, puntos: Partial<typeof SIN_PUNTOS> = {}) {
  const dni = await sembrarFicha({ puntos: { ...SIN_PUNTOS, ...puntos } });
  await entrarConCuentaNueva(page, "Ana Puntos");
  await page.goto("/cuenta/compras");
  await vincular(page, dni);
  await page.goto("/cuenta/puntos");
  return dni;
}

test("sin sesión manda a ingresar", async ({ page }) => {
  await page.goto("/cuenta/puntos");
  await expect(page).toHaveURL(/\/cuenta\/ingresar$/);
});

test("sin vínculo invita a vincular las compras", async ({ page }) => {
  await entrarConCuentaNueva(page, "Ana Puntos");
  await page.goto("/cuenta");
  await page.getByRole("link", { name: /Mis puntos/ }).click();
  await expect(page.getByText("Vincula tus compras para ver tus puntos.")).toBeVisible();
  await page.getByRole("link", { name: "Vincular mis compras" }).click();
  await expect(page).toHaveURL(/\/cuenta\/compras$/);
});

test("PT-43: saldo, valor y puntos por liberar", async ({ page }) => {
  await entrarVinculada(page, { inscrito: "si", disponible: 1300, porLiberar: 95 });
  await expect(page.getByText(/^1.300 puntos$/)).toBeVisible();
  await expect(page.getByText("Valen S/ 26.00 de descuento.")).toBeVisible();
  await expect(page.getByText("Tienes 95 más por liberar")).toBeVisible();
  await expect(boton(page, "Inscribirme")).toHaveCount(0);
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra).toBeLessThanOrEqual(0);
});

test("PT-44: se inscribe solo si acepta los términos", async ({ page }) => {
  await entrarVinculada(page);
  await expect(page.getByText("Términos v1 de prueba.")).toBeVisible();
  const casilla = page.getByLabel("Leí y acepto los términos");
  await expect(casilla).not.toBeChecked();
  await boton(page, "Inscribirme").click();
  await expect(alerta(page)).toContainText("Marca la casilla");
  await casilla.check();
  await boton(page, "Inscribirme").click();
  await expect(page.getByText("Listo: ya estás en el programa.")).toBeInViewport();
  await expect(page.getByText("0 puntos", { exact: true })).toBeVisible();
});

test("si los términos cambian mientras los lee, los muestra de nuevo", async ({ page }) => {
  const dni = await entrarVinculada(page, { inscrito: "retirado" });
  await expect(page.getByText("Te retiraste del programa")).toBeVisible();
  await sembrarFicha({ puntos: { ...SIN_PUNTOS, terminos: "v2" } }, dni);
  await page.getByLabel("Leí y acepto los términos").check();
  await boton(page, "Inscribirme").click();
  await expect(page.getByText("Los términos cambiaron")).toBeVisible();
  await expect(page.getByText("Términos v2 de prueba.")).toBeVisible();
  await expect(page.getByLabel("Leí y acepto los términos")).not.toBeChecked();
  await page.getByLabel("Leí y acepto los términos").check();
  await boton(page, "Inscribirme").click();
  await expect(page.getByText("Listo: ya estás en el programa.")).toBeVisible();
});

test("con el ERP caído avisa y no ofrece inscribirse", async ({ page }) => {
  const dni = await entrarVinculada(page, { inscrito: "si", disponible: 300 });
  await sembrarFicha({ caido: true }, dni);
  await page.reload();
  await expect(alerta(page)).toContainText("No pudimos consultar tus puntos");
  await expect(boton(page, "Inscribirme")).toHaveCount(0);
});
