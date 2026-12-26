import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ipDelVisitante } from "@/busqueda/ip";
import { crearLimitador } from "@/busqueda/limitador";
import { entorno } from "@/config/servidor";
import { crearClienteErp } from "@/reconciliacion/cliente-erp";

// Lo que comparten la pantalla y las acciones del pedido. Los contadores viven en este proceso.

const limiteEnvios = crearLimitador({
  ventanaMs: 60_000,
  maxPorClave: entorno.CHECKOUT_LIMITE_POR_MINUTO,
  maxGlobal: entorno.CHECKOUT_LIMITE_GLOBAL_POR_MINUTO,
  maxClaves: 10_000,
});
// Ver la pantalla también consulta al ERP: se limita como las cotizaciones del carrito.
const limiteVistas = crearLimitador({
  ventanaMs: 60_000,
  maxPorClave: entorno.ENVIO_LIMITE_POR_MINUTO,
  maxGlobal: entorno.ENVIO_LIMITE_GLOBAL_POR_MINUTO,
  maxClaves: 10_000,
});

/** Apagado por configuración, el pedido no existe. */
export function exigirPedidosActivos(): void {
  if (!entorno.PEDIDOS_WEB_ACTIVOS) notFound();
}

export const puedeEnviar = (clienteId: string): boolean =>
  limiteEnvios.comprobar(clienteId).permitido;

export async function puedeCotizar(): Promise<boolean> {
  const ip = ipDelVisitante((await headers()).get("x-forwarded-for"), entorno.PROXIES_CONFIABLES);
  return limiteVistas.comprobar(ip).permitido;
}

/** `intentos` repite la misma clave de idempotencia ante fallas de red: no duplica. */
export function clienteErpDePedidos() {
  const { ERP_API_URL: url, ERP_API_TOKEN: token } = entorno;
  return url && token ? crearClienteErp({ url, token, intentos: 2, timeoutMs: 8_000 }) : null;
}
