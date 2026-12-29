import { expect, test } from "@playwright/test";
import { TIENDAS } from "../e2e/datos-pago";

test("las tiendas del ERP con su dirección y horario, y sin inventar el que falta", async ({
  page,
}) => {
  await page.goto("/tiendas");
  await expect(page.locator("main h2")).toHaveText(Object.values(TIENDAS).map((t) => t.nombre));
  const seccion = (nombre: string) =>
    page.locator("main section").filter({ has: page.getByRole("heading", { name: nombre }) });
  await expect(seccion(TIENDAS.completa.nombre)).toContainText("Av. de Prueba 100, Miraflores");
  await expect(seccion(TIENDAS.completa.nombre)).toContainText("Lun a sáb de 10:00 a 20:00");
  await expect(seccion(TIENDAS.seAgota.nombre)).toContainText("Por confirmar: horario");
});
