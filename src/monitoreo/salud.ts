import { max } from "drizzle-orm";
import type { BaseDeDatos } from "@/db/cliente";
import { reconciliaciones } from "@/db/esquema";

export type Salud = {
  base: "ok" | "falla";
  reconciliacion: "ok" | "atrasada" | "desconocida";
};

/** Corre cada noche: 24 horas y 2 de margen. */
const HORAS_SIN_RECONCILIAR = 26;

export const estaBien = (salud: Salud): boolean =>
  salud.base === "ok" && salud.reconciliacion === "ok";

/** Lo que revisa el vigilante externo. No dice la causa: la respuesta es pública. */
export async function revisarSalud(
  db: BaseDeDatos,
  ahora: Date,
  tiempoMaximoMs = 3_000,
): Promise<Salud> {
  let reloj: ReturnType<typeof setTimeout> | undefined;
  try {
    const [fila] = await Promise.race([
      db.select({ ultima: max(reconciliaciones.terminadoEn) }).from(reconciliaciones),
      new Promise<never>((_, no) => {
        reloj = setTimeout(() => no(new Error("La base no contestó a tiempo")), tiempoMaximoMs);
      }),
    ]);
    const limite = ahora.getTime() - HORAS_SIN_RECONCILIAR * 3_600_000;
    const aTiempo = fila?.ultima != null && fila.ultima.getTime() >= limite;
    return { base: "ok", reconciliacion: aTiempo ? "ok" : "atrasada" };
  } catch {
    return { base: "falla", reconciliacion: "desconocida" };
  } finally {
    clearTimeout(reloj);
  }
}
