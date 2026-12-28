import { headers } from "next/headers";
import { ipDelVisitante } from "@/busqueda/ip";
import { crearLimitador, type Limitador } from "@/busqueda/limitador";
import { entorno } from "@/config/servidor";
import type { Dinero } from "@/dinero/dinero";
import { crearClienteErp, type ClienteCheckout } from "@/reconciliacion/cliente-erp";
import { crearCortacircuito } from "@/reconciliacion/cortacircuito";
import type { CarritoResuelto } from "./carrito";
import { consultarCupon, type ResumenCupon } from "./cupon";
import { consultarEnvio, type Entrega, type ResumenEnvio } from "./envio";

// Consultas del carrito al ERP. El límite va aquí y no en los formularios: las cookies se pueden
// escribir a mano y recargar la página (por ejemplo, para adivinar cupones). Los contadores viven
// en memoria de este proceso.
const crear = (maxPorClave: number, maxGlobal: number) =>
  crearLimitador({ ventanaMs: 60_000, maxPorClave, maxGlobal, maxClaves: 10_000 });

const limiteCupon = crear(entorno.CUPON_LIMITE_POR_MINUTO, entorno.CUPON_LIMITE_GLOBAL_POR_MINUTO);
const limiteEnvio = crear(entorno.ENVIO_LIMITE_POR_MINUTO, entorno.ENVIO_LIMITE_GLOBAL_POR_MINUTO);

async function permitido(limite: Limitador): Promise<boolean> {
  const ip = ipDelVisitante((await headers()).get("x-forwarded-for"), entorno.PROXIES_CONFIABLES);
  return limite.comprobar(ip).permitido;
}

// Con el ERP caído, cada visita al carrito esperaría 8 segundos (cupón y envío).
const corta = crearCortacircuito({ fallosSeguidos: 3, pausaMs: 30_000 });

// La clienta espera la página: un solo intento y poco tiempo.
function clienteErp(): Pick<ClienteCheckout, "consultarDisponibilidad" | "cotizarEnvio"> | null {
  const { ERP_API_URL: url, ERP_API_TOKEN: token } = entorno;
  if (!url || !token) return null;
  const erp = crearClienteErp({ url, token, intentos: 1, timeoutMs: 4_000 });
  return {
    consultarDisponibilidad: (s) => corta.ejecutar(() => erp.consultarDisponibilidad(s)),
    cotizarEnvio: (s) => corta.ejecutar(() => erp.cotizarEnvio(s)),
  };
}

export async function resumenDelCupon(
  carrito: CarritoResuelto,
  codigo: string,
): Promise<ResumenCupon | null> {
  return consultarCupon({
    carrito,
    codigo,
    cliente: clienteErp(),
    permitido: await permitido(limiteCupon),
  });
}

export async function resumenDelEnvio(
  entrega: Entrega,
  totalProductos: Dinero | null,
): Promise<ResumenEnvio> {
  return consultarEnvio({
    entrega,
    totalProductos,
    cliente: clienteErp(),
    permitido: await permitido(limiteEnvio),
  });
}
