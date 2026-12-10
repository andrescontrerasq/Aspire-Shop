import { z } from "zod";
import { normalizarTelefono } from "./telefono";

// Dirección de entrega de la cuenta. Entrada externa: se valida todo y se descartan los campos
// desconocidos. El id de la cliente nunca viene del formulario: sale de la sesión (ADR 0007).

const texto = (min: number, max: number) => z.string().trim().min(min).max(max);

const referencia = z
  .preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    texto(1, 200).optional(),
  )
  .transform((v) => v ?? null);

export const esquemaDireccion = z.object({
  destinatario: texto(2, 120),
  linea: texto(5, 200),
  referencia,
  distrito: texto(2, 60),
  provincia: texto(2, 60),
  departamento: texto(2, 60),
  telefono: z
    .string()
    .trim()
    .transform((v, ctx) => {
      const normalizado = normalizarTelefono(v);
      if (!normalizado) {
        ctx.addIssue({ code: "custom", message: "Escribe un celular peruano de 9 dígitos." });
        return z.NEVER;
      }
      return normalizado;
    }),
  predeterminada: z
    .string()
    .optional()
    .transform((v) => v === "on"),
});

export type DatosDireccion = z.infer<typeof esquemaDireccion>;
