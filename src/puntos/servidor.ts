import { crearLimitador } from "@/busqueda/limitador";
import { entorno } from "@/config/servidor";
import { crearClienteErp, type ClientePuntos } from "@/reconciliacion/cliente-erp";

// Lo que comparten las pantallas y las acciones de puntos. Los contadores viven en este proceso y
// quedan por debajo de lo que admite el ERP por minuto para toda la tienda (60 lecturas de saldo y
// 20 inscripciones).

const limitador = (maxPorClave: number, maxGlobal: number) =>
  crearLimitador({ ventanaMs: 60_000, maxPorClave, maxGlobal, maxClaves: 10_000 });

const lecturas = limitador(20, entorno.HISTORIAL_LIMITE_GLOBAL_POR_MINUTO);
const inscripciones = limitador(3, 15);

export const puedeVerPuntos = (id: string): boolean => lecturas.comprobar(id).permitido;
export const puedeInscribirse = (id: string): boolean => inscripciones.comprobar(id).permitido;

/** El ERP corta a los 10 s: se espera un poco más para saber cómo terminó. */
export function clienteErpDePuntos(): ClientePuntos | null {
  const { ERP_API_URL: url, ERP_API_TOKEN: token } = entorno;
  return url && token ? crearClienteErp({ url, token, intentos: 2, timeoutMs: 12_000 }) : null;
}
