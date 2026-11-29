import { z } from "zod";

// Sobre de un evento del ERP (spec 4.2). El contenido de `datos` por tipo llega con
// `packages/contratos` (W1a); mientras tanto solo se exige que sea un objeto sin costos.

export const TIPOS_EVENTO = [
  "categoria",
  "marca",
  "producto",
  "precio",
  "disponibilidad",
  "tarifa_envio",
] as const;

export type TipoEvento = (typeof TIPOS_EVENTO)[number];

// Cabe en bigint de PostgreSQL.
const MAXIMA_VERSION = 9223372036854775807n;

const CLAVE_PROHIBIDA = /^(costo|margen)/i;

/** Rutas (sin valores) de las claves de costo o margen, a cualquier profundidad. */
function rutasConCostos(valor: unknown, ruta: string[] = []): string[][] {
  if (Array.isArray(valor)) {
    return valor.flatMap((item, i) => rutasConCostos(item, [...ruta, String(i)]));
  }
  if (valor !== null && typeof valor === "object") {
    return Object.entries(valor).flatMap(([clave, hijo]) =>
      CLAVE_PROHIBIDA.test(clave) ? [[...ruta, clave]] : rutasConCostos(hijo, [...ruta, clave]),
    );
  }
  return [];
}

const esquemaSobre = z.object({
  id: z.uuid(),
  tipo: z.enum(TIPOS_EVENTO),
  entidad_id: z.uuid(),
  // Entero positivo como texto: sale de una secuencia de PostgreSQL y puede pasar de 2^31.
  version: z
    .string()
    .refine((v) => /^[1-9]\d{0,18}$/.test(v) && BigInt(v) <= MAXIMA_VERSION, "versión inválida"),
  ocurrido_en: z.iso.datetime(),
  esquema: z.literal(1),
  datos: z.record(z.string(), z.unknown()).superRefine((datos, ctx) => {
    for (const ruta of rutasConCostos(datos)) {
      ctx.addIssue({ code: "custom", path: ruta, message: "campo de costo o margen" });
    }
  }),
});

export type Sobre = z.infer<typeof esquemaSobre>;

export type ResultadoSobre = { ok: true; sobre: Sobre } | { ok: false; rutas: string[] };

/** En caso de error devuelve solo las rutas de los campos inválidos, nunca sus valores. */
export function leerSobre(entrada: unknown): ResultadoSobre {
  const resultado = esquemaSobre.safeParse(entrada);
  if (resultado.success) return { ok: true, sobre: resultado.data };
  const rutas = [...new Set(resultado.error.issues.map((i) => i.path.join(".") || "(raíz)"))];
  return { ok: false, rutas };
}
