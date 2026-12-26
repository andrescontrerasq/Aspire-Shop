import { DEPARTAMENTOS } from "../../contratos/esquemas/ubigeos";
import datos from "./datos.json";

// Ubigeos del INEI (ver ORIGEN.md). El pedido exige el distrito real, de 6 dígitos.

export type Opcion = { codigo: string; nombre: string };

const porNombre = (a: Opcion, b: Opcion) => a.nombre.localeCompare(b.nombre, "es");

function hijos(tabla: Record<string, string>, prefijo: string): Opcion[] {
  return Object.entries(tabla)
    .filter(([codigo]) => codigo.startsWith(prefijo))
    .map(([codigo, nombre]) => ({ codigo, nombre }))
    .sort(porNombre);
}

export const departamentos = (): Opcion[] => hijos(DEPARTAMENTOS, "");

export const provinciasDe = (departamento: string): Opcion[] =>
  departamento.length === 2 ? hijos(datos.provincias, departamento) : [];

export const distritosDe = (provincia: string): Opcion[] =>
  provincia.length === 4 ? hijos(datos.distritos, provincia) : [];

const de = (tabla: Record<string, string>, codigo: string): string | undefined =>
  Object.hasOwn(tabla, codigo) ? tabla[codigo] : undefined;

export function lugarDeUbigeo(
  ubigeo: string,
): { distrito: string; provincia: string; departamento: string } | null {
  const distrito = de(datos.distritos, ubigeo);
  const provincia = de(datos.provincias, ubigeo.slice(0, 4));
  const departamento = de(DEPARTAMENTOS, ubigeo.slice(0, 2));
  return distrito && provincia && departamento ? { distrito, provincia, departamento } : null;
}
