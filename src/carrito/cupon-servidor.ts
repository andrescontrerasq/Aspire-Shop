import { headers } from "next/headers";
import { ipDelVisitante } from "@/busqueda/ip";
import { crearLimitador } from "@/busqueda/limitador";
import { entorno } from "@/config/servidor";
import { crearClienteErp } from "@/reconciliacion/cliente-erp";
import type { CarritoResuelto } from "./carrito";
import { consultarCupon, type ResumenCupon } from "./cupon";

// El límite va en la consulta al ERP y no en el formulario: la cookie se puede escribir a mano y
// recargar la página para probar códigos. Los contadores viven en memoria de este proceso.
const limite = crearLimitador({
  ventanaMs: 60_000,
  maxPorClave: entorno.CUPON_LIMITE_POR_MINUTO,
  maxGlobal: entorno.CUPON_LIMITE_GLOBAL_POR_MINUTO,
  maxClaves: 10_000,
});

// La clienta espera la página: un solo intento y poco tiempo.
function clienteErp() {
  const { ERP_API_URL: url, ERP_API_TOKEN: token } = entorno;
  return url && token ? crearClienteErp({ url, token, intentos: 1, timeoutMs: 4_000 }) : null;
}

export async function resumenDelCupon(
  carrito: CarritoResuelto,
  codigo: string,
): Promise<ResumenCupon | null> {
  const ip = ipDelVisitante((await headers()).get("x-forwarded-for"), entorno.PROXIES_CONFIABLES);
  return consultarCupon({
    carrito,
    codigo,
    cliente: clienteErp(),
    permitido: limite.comprobar(ip).permitido,
  });
}
