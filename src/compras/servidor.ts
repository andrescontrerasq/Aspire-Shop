import { crearLimitador } from "@/busqueda/limitador";
import { entorno } from "@/config/servidor";
import { crearClienteErp, type ClienteCompras } from "@/reconciliacion/cliente-erp";

// Lo que comparten la pantalla y las acciones de «Mis compras». Los contadores viven en este proceso
// y quedan por debajo de lo que admite el ERP por minuto para toda la tienda (60 lecturas, 30
// códigos, 30 confirmaciones, 20 desvínculos). El ERP cuenta además por documento y por cuenta.

const limitador = (maxPorClave: number, maxGlobal: number) =>
  crearLimitador({ ventanaMs: 60_000, maxPorClave, maxGlobal, maxClaves: 10_000 });

const lecturas = limitador(20, entorno.HISTORIAL_LIMITE_GLOBAL_POR_MINUTO);
const codigos = limitador(3, 25);
const confirmaciones = limitador(8, 25);
const desvinculos = limitador(3, 15);

export const puedeVerCompras = (id: string): boolean => lecturas.comprobar(id).permitido;
export const puedePedirCodigo = (id: string): boolean => codigos.comprobar(id).permitido;
export const puedeConfirmarCodigo = (id: string): boolean => confirmaciones.comprobar(id).permitido;
export const puedeDesvincular = (id: string): boolean => desvinculos.comprobar(id).permitido;

/** El ERP corta a los 10 s: se espera un poco más para saber cómo terminó. */
export function clienteErpDeCompras(): ClienteCompras | null {
  const { ERP_API_URL: url, ERP_API_TOKEN: token } = entorno;
  return url && token ? crearClienteErp({ url, token, intentos: 2, timeoutMs: 12_000 }) : null;
}
