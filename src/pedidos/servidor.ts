import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ipDelVisitante } from "@/busqueda/ip";
import { crearLimitador } from "@/busqueda/limitador";
import { entorno } from "@/config/servidor";
import { reportarError } from "@/monitoreo/servidor";
import { crearClienteErp, type LocalDeRecojo } from "@/reconciliacion/cliente-erp";
import { crearCortacircuito } from "@/reconciliacion/cortacircuito";
import { crearTiendas } from "./tiendas";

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

// El ERP admite por minuto, para toda la tienda, 20 formularios y 120 consultas de estado.
const limiteFormularios = crearLimitador({
  ventanaMs: 60_000,
  maxPorClave: entorno.PAGO_LIMITE_POR_MINUTO,
  maxGlobal: entorno.PAGO_LIMITE_GLOBAL_POR_MINUTO,
  maxClaves: 10_000,
});
// Sin tope global propio que estorbe: quien ya pagó debe poder confirmarlo.
const limiteConfirmaciones = crearLimitador({
  ventanaMs: 60_000,
  maxPorClave: 10,
  maxGlobal: 1_000,
  maxClaves: 10_000,
});
const limiteEstados = crearLimitador({
  ventanaMs: 60_000,
  maxPorClave: 30,
  maxGlobal: 120,
  maxClaves: 10_000,
});

/** Apagado por configuración, el pedido no existe. */
export function exigirPedidosActivos(): void {
  if (!entorno.PEDIDOS_WEB_ACTIVOS) notFound();
}

export const puedeEnviar = (clienteId: string): boolean =>
  limiteEnvios.comprobar(clienteId).permitido;

export const puedePedirFormulario = (clienteId: string): boolean =>
  limiteFormularios.comprobar(clienteId).permitido;

export const puedeConfirmarPago = (clienteId: string): boolean =>
  limiteConfirmaciones.comprobar(clienteId).permitido;

export const puedeConsultarEstado = (clienteId: string): boolean =>
  limiteEstados.comprobar(clienteId).permitido;

export async function puedeCotizar(): Promise<boolean> {
  const ip = ipDelVisitante((await headers()).get("x-forwarded-for"), entorno.PROXIES_CONFIABLES);
  return limiteVistas.comprobar(ip).permitido;
}

/** `intentos` repite la misma clave de idempotencia ante fallas de red: no duplica. */
export function clienteErpDePedidos({
  intentos = 2,
  timeoutMs = 8_000,
}: { intentos?: number; timeoutMs?: number } = {}) {
  const { ERP_API_URL: url, ERP_API_TOKEN: token } = entorno;
  return url && token ? crearClienteErp({ url, token, intentos, timeoutMs }) : null;
}

// También la espera `/tiendas`, que es pública: un intento y poco tiempo.
const erpDeTiendas = clienteErpDePedidos({ intentos: 1, timeoutMs: 4_000 });
const tiendas =
  erpDeTiendas &&
  crearTiendas({
    erp: erpDeTiendas,
    corta: crearCortacircuito({ fallosSeguidos: 3, pausaMs: 30_000 }),
    alFallar: (error) => reportarError("tiendas", error),
  });

/** Las tiendas activas del ERP, donde también se recoge, o nulo si el ERP no responde y no hay copia. */
export async function tiendasDeRecojo(): Promise<LocalDeRecojo[] | null> {
  try {
    return tiendas ? await tiendas.obtener() : null;
  } catch {
    return null;
  }
}
