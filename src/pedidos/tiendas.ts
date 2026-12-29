import { crearMemoria, type Memoria } from "@/catalogo/memoria";
import { lugarDeUbigeo } from "@/ubigeo/ubigeo";
import type { ClienteCheckout, LocalDeRecojo } from "@/reconciliacion/cliente-erp";
import type { Cortacircuito } from "@/reconciliacion/cortacircuito";
import type { RecojoPorTienda } from "./cotizar";

// Las tiendas donde se recoge un pedido (ERP: recojo-tienda.md, 2.1). Casi no cambian y el ERP admite
// 10 consultas por minuto: se guardan en la memoria del proceso y, si el ERP cae, sirve la última copia.

/** Lo que puede tardar en verse un horario nuevo. */
const VIGENCIA_MS = 10 * 60_000;

export function crearTiendas({
  erp,
  corta,
  alFallar,
}: {
  erp: Pick<ClienteCheckout, "localesDeRecojo">;
  corta: Cortacircuito;
  alFallar: (error: unknown) => void;
}): Memoria<LocalDeRecojo[]> {
  return crearMemoria({
    leer: () => corta.ejecutar(() => erp.localesDeRecojo()),
    versionActual: () => 0,
    vigenciaMs: VIGENCIA_MS,
    esperaMs: 1_000,
    reintentoMs: 30_000,
    alFallar,
  });
}

export type OpcionDeRecojo = LocalDeRecojo & { disponible: boolean };

/**
 * Qué tiendas mostrar y si cada una tiene todo el pedido. Manda la disponibilidad, que es del momento:
 * una tienda que ya no viene ahí se desactivó, aunque siga en la copia.
 */
export function opcionesDeRecojo(
  tiendas: readonly LocalDeRecojo[],
  recojo: RecojoPorTienda,
): OpcionDeRecojo[] {
  const disponible = new Map(recojo.map((r) => [r.local_id, r.disponible]));
  return tiendas.flatMap((t) => {
    const tiene = disponible.get(t.id);
    return tiene === undefined ? [] : [{ ...t, disponible: tiene }];
  });
}

/** La dirección con su distrito, sin repetirlo si el ERP ya lo escribió. */
export function direccionDeTienda({ direccion, ubigeo }: LocalDeRecojo): string {
  const distrito = lugarDeUbigeo(ubigeo)?.distrito;
  if (!distrito || direccion.toLowerCase().includes(distrito.toLowerCase())) return direccion;
  return `${direccion}, ${distrito}`;
}
