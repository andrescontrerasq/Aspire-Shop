import { expect, test } from "@playwright/test";

// Pedido (W5): apagado por configuración hasta que exista el pago. Encendido necesita el ERP, que el
// build de producción solo acepta por https: esos casos van en `e2e-pago/`, con `next dev`.

test("apagado, la pantalla del pedido no existe", async ({ page }) => {
  const respuesta = await page.goto("/checkout");
  expect(respuesta?.status()).toBe(404);
});

test("apagado, el carrito no ofrece hacer el pedido", async ({ page }) => {
  await page.goto("/producto/EJ-ZAP-001?color=Negro&talla=40");
  await page.getByRole("button", { name: "Agregar al carrito" }).click();
  await expect(page).toHaveURL(/\/carrito$/);
  await expect(page.getByText("Pagar (próximamente)")).toBeVisible();
  await expect(page.getByRole("link", { name: "Continuar con el pedido" })).toHaveCount(0);
});
