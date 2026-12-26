import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { solicitudConfirmarPago } from "../../contratos/esquemas";
import { LLAVE_PUBLICA_SIMULADOR, respuestasSimuladas, usaSimulador } from "./simulador";

describe("usaSimulador", () => {
  it("solo con la llave del simulador y fuera de producción", () => {
    expect(usaSimulador(LLAVE_PUBLICA_SIMULADOR, "development")).toBe(true);
    expect(usaSimulador(LLAVE_PUBLICA_SIMULADOR, "test")).toBe(true);
    expect(usaSimulador(LLAVE_PUBLICA_SIMULADOR, "production")).toBe(false);
    expect(usaSimulador("69876357:testpublickey_x", "development")).toBe(false);
  });
});

describe("respuestasSimuladas", () => {
  const { aprobada, rechazada } = respuestasSimuladas("PW-000001", "289.80");

  it("cumplen el contrato y van firmadas con la clave HMAC de prueba", () => {
    for (const r of [aprobada, rechazada]) {
      expect(solicitudConfirmarPago.safeParse(r).success).toBe(true);
      expect(r["kr-hash"]).toBe(
        createHmac("sha256", "simulador-clave-hmac-de-prueba").update(r["kr-answer"]).digest("hex"),
      );
      expect(r["kr-hash-key"]).toBe("sha256_hmac");
    }
  });

  it("llevan el pedido, el monto en céntimos y el resultado", () => {
    expect(JSON.parse(aprobada["kr-answer"])).toMatchObject({
      orderStatus: "PAID",
      orderDetails: { orderId: "PW-000001" },
      transactions: [{ amount: 28980, currency: "PEN" }],
    });
    expect(JSON.parse(rechazada["kr-answer"])).toMatchObject({ orderStatus: "UNPAID" });
  });

  it.each([
    ["0.05", 5],
    ["1.10", 110],
    ["1299.99", 129999],
  ])("convierte %s sin decimales flotantes", (monto, centimos) => {
    const { transactions } = JSON.parse(
      respuestasSimuladas("PW-000001", monto).aprobada["kr-answer"],
    ) as { transactions: [{ amount: number }] };
    expect(transactions[0].amount).toBe(centimos);
  });

  it("cada resultado es otra transacción", () => {
    const uuid = (r: { "kr-answer": string }) =>
      (JSON.parse(r["kr-answer"]) as { transactions: [{ uuid: string }] }).transactions[0].uuid;
    expect(uuid(aprobada)).not.toBe(uuid(rechazada));
  });
});
