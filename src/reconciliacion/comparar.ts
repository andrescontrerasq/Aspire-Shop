import type { Evento } from "../../contratos/esquemas";

// Reglas puras de la reconciliación nocturna (spec tienda.md, sección 8): qué se aplica de la
// instantánea del ERP y cómo se cuentan las diferencias. Sin base de datos ni red.

export type TipoEntidad = Evento["tipo"];

/** Lo que se informa al ERP (`solicitudReconciliacion`): solo estos cuatro tipos. */
export const TIPOS_INFORMADOS = ["producto", "precio", "disponibilidad", "tarifa_envio"] as const;

export type Diferencias = Record<TipoEntidad, number>;

export function sinDiferencias(): Diferencias {
  // La instantánea también trae los avisos de anonimización ya enviados: si uno se perdió, se aplica.
  return {
    categoria: 0,
    marca: 0,
    producto: 0,
    precio: 0,
    disponibilidad: 0,
    tarifa_envio: 0,
    cliente_anonimizado: 0,
    pedido_anonimizado: 0,
  };
}

export function clave(tipo: TipoEntidad, entidadId: string): string {
  return `${tipo}:${entidadId.toLowerCase()}`;
}

/**
 * Se aplica la versión del ERP si la tienda no tiene la entidad o tiene una versión menor. Con
 * una versión igual o mayor no se toca: la copia de la tienda nunca gana, pero tampoco se
 * reaplica lo que ya está.
 */
export function debeAplicarse(versionErp: string, versionLocal: bigint | undefined): boolean {
  return versionLocal === undefined || BigInt(versionErp) > versionLocal;
}

/** De cada lote de la instantánea, solo los que hay que aplicar (en el orden recibido). */
export function porAplicar(items: readonly Evento[], versiones: ReadonlyMap<string, bigint>) {
  return items.filter((item) =>
    debeAplicarse(item.version, versiones.get(clave(item.tipo, item.entidad_id))),
  );
}

/** Conteos que viajan al ERP: categoría y marca se corrigen igual, pero el contrato no las lleva. */
export function diferenciasInformadas(d: Diferencias) {
  return {
    producto: d.producto,
    precio: d.precio,
    disponibilidad: d.disponibilidad,
    tarifa_envio: d.tarifa_envio,
  };
}

export function total(d: Diferencias): number {
  return Object.values(d).reduce((suma, n) => suma + n, 0);
}

/** El día en Lima (AAAA-MM-DD) de un instante: la `fecha` del informe. */
export function fechaEnLima(instante: Date): string {
  // en-CA escribe la fecha como AAAA-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instante);
}
