import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { sql } from "drizzle-orm";
import { conBase } from "../e2e/datos-cuentas";
import { SECRETO_EVENTOS_E2E } from "../e2e/datos-pago";
import { firmar } from "../src/eventos/firma";

// El catálogo vive en memoria (ADR 0009): un cambio del ERP se debe ver en la siguiente visita, sin
// esperar a que la copia venza (60 s).
test("un precio nuevo del ERP se ve en la siguiente visita", async ({ page, request }) => {
  const ficha = "/producto/EJ-PEL-004?color=Blanco&talla=4";
  await page.goto(ficha);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pelota de fútbol");
  await expect(page.getByText("S/ 87.30")).toHaveCount(0);

  const filas = await conBase((db) =>
    db.execute(sql`select s.id from skus s join productos p on p.id = s.producto_id
                   where p.codigo = 'EJ-PEL-004'`),
  );
  const cuerpo = JSON.stringify({
    eventos: filas.map((fila) => ({
      id: randomUUID(),
      tipo: "precio",
      entidad_id: fila.id,
      version: String(Date.now()),
      ocurrido_en: new Date().toISOString(),
      esquema: 1,
      datos: { precio: "87.30", precio_anterior: null },
    })),
  });
  const respuesta = await request.post("/api/eventos", {
    headers: {
      "content-type": "application/json",
      "aspire-firma": firmar({
        secreto: SECRETO_EVENTOS_E2E,
        cuerpo,
        t: Math.floor(Date.now() / 1000),
      }),
    },
    data: Buffer.from(cuerpo),
  });
  expect(respuesta.status()).toBe(200);

  await page.goto(ficha);
  await expect(page.getByText("S/ 87.30").first()).toBeVisible({ timeout: 5_000 });
});
