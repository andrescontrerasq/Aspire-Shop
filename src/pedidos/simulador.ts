import { createHmac, randomUUID } from "node:crypto";
import { Dinero } from "@/dinero/dinero";
import type { SolicitudConfirmarPago } from "@/reconciliacion/cliente-erp";

// Pasarela simulada para desarrollo y pruebas. El ERP con `PASARELA=simulador` entrega el formulario
// pero no tiene dónde pagarlo: aquí se arma la respuesta que daría el navegador, firmada como la
// espera el ERP. Las llaves son las de prueba de su simulador (`packages/pasarela`), no secretos, y
// el ERP se niega a usarlas en producción.

export const LLAVE_PUBLICA_SIMULADOR = "simulador:llave-publica-de-prueba";
const CLAVE_HMAC_DE_PRUEBA = "simulador-clave-hmac-de-prueba";

export function usaSimulador(llavePublica: string, modo: string | undefined): boolean {
  return modo !== "production" && llavePublica === LLAVE_PUBLICA_SIMULADOR;
}

export type RespuestasSimuladas = Record<"aprobada" | "rechazada", SolicitudConfirmarPago>;

export function respuestasSimuladas(numero: string, monto: string): RespuestasSimuladas {
  const centimos = Number(Dinero.desde(monto).aTexto().replace(".", ""));
  const firmar = (estado: "PAID" | "UNPAID"): SolicitudConfirmarPago => {
    const respuesta = JSON.stringify({
      orderStatus: estado,
      orderDetails: { orderId: numero, orderTotalAmount: centimos, orderCurrency: "PEN" },
      transactions: [{ uuid: randomUUID().replaceAll("-", ""), amount: centimos, currency: "PEN" }],
    });
    return {
      "kr-answer": respuesta,
      "kr-hash": createHmac("sha256", CLAVE_HMAC_DE_PRUEBA).update(respuesta).digest("hex"),
      "kr-hash-algorithm": "sha256_hmac",
      "kr-hash-key": "sha256_hmac",
      "kr-answer-type": "V4/Payment",
    };
  };
  return { aprobada: firmar("PAID"), rechazada: firmar("UNPAID") };
}
