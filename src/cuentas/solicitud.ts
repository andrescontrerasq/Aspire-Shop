import { headers } from "next/headers";
import { ipDelVisitante } from "@/busqueda/ip";
import { entorno } from "@/config/servidor";
import { baseDeDatos } from "@/db/servidor";
import { CABECERA_IP } from "./auth";
import { registrarIntento } from "./limite-intentos";

// Utilidades de las acciones del servidor de cuentas.

export async function cabecerasConIp(): Promise<{ cabeceras: Headers; ip: string }> {
  const recibidas = await headers();
  const ip = ipDelVisitante(recibidas.get("x-forwarded-for"), entorno.PROXIES_CONFIABLES);
  const cabeceras = new Headers(recibidas);
  cabeceras.set(CABECERA_IP, ip);
  return { cabeceras, ip };
}

/** Cuenta un intento de la IP para esa acción; `false` si ya pasó el máximo de la ventana. */
export async function dentroDelLimite(
  clave: string,
  ip: string,
  limite: { max: number; ventanaSegundos: number },
): Promise<boolean> {
  return registrarIntento(baseDeDatos(), `ip:${clave}:${ip}`, limite);
}

export function textoDe(formData: FormData, campo: string): string {
  const valor = formData.get(campo);
  return typeof valor === "string" ? valor : "";
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const esUuid = (valor: string): boolean => UUID.test(valor);
