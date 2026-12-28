import type { OpcionesDeCanje } from "@/componentes/puntos/CanjeDePuntos";
import { Dinero } from "@/dinero/dinero";
import type { PedidoVigente } from "@/pedidos/registro";
import { leerPuntos } from "./programa";
import { clienteErpDePuntos, puedeVerPuntos } from "./servidor";

/** Qué puede hacer la clienta con sus puntos en el pedido que tiene reservado. */
export async function opcionesDeCanje(
  clienteId: string,
  { canje, pagoAbierto }: PedidoVigente,
): Promise<OpcionesDeCanje> {
  if (canje) {
    return {
      tipo: "aplicado",
      puntos: canje.puntos,
      descuento: Dinero.desde(canje.monto).formatearSoles(),
      total: Dinero.desde(canje.total).formatearSoles(),
      editable: !pagoAbierto,
    };
  }
  if (pagoAbierto || !puedeVerPuntos(clienteId)) return { tipo: "nada" };
  // Los puntos son opcionales: si el ERP tarda, no se retiene la pantalla de pago.
  const erp = clienteErpDePuntos({ intentos: 1, timeoutMs: 4_000 });
  const r = erp ? await leerPuntos(erp, clienteId) : ({ tipo: "falla" } as const);
  if (r.tipo === "sin_vinculo") return { tipo: "sin_vinculo" };
  if (r.tipo === "falla" || r.puntos.inscrito !== "si") return { tipo: "nada" };
  const p = r.puntos;
  if (p.disponible < p.minimo) return { tipo: "nada" };
  return {
    tipo: "disponible",
    disponible: p.disponible,
    valor: Dinero.desde(p.valor_disponible).formatearSoles(),
    minimo: p.minimo,
    multiplo: p.multiplo,
    tope: p.tope_porcentaje,
  };
}
