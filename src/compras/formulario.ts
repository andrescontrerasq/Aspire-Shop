import { z } from "zod";
import { esDocumentoValido, normalizarDocumento } from "@/cuentas/documento";

// Formularios de «Mis compras». El ERP también acepta carné de extranjería (CE), que «Mis datos» no
// guarda: aquí el documento solo se manda al ERP, no se guarda.

export const TIPOS_DOCUMENTO_COMPRAS = ["dni", "ce", "ruc"] as const;
export type DocumentoDeCompras = z.output<typeof esquemaDocumentoDeCompras>;

export const esquemaDocumentoDeCompras = z
  .object({
    tipoDocumento: z.enum(TIPOS_DOCUMENTO_COMPRAS),
    numeroDocumento: z.string().transform((n) => normalizarDocumento(n).toUpperCase()),
  })
  .superRefine((d, ctx) => {
    const valido =
      d.tipoDocumento === "ce"
        ? /^[A-Z0-9]{8,12}$/.test(d.numeroDocumento)
        : esDocumentoValido(d.tipoDocumento, d.numeroDocumento);
    if (!valido) {
      ctx.addIssue({
        code: "custom",
        path: ["numeroDocumento"],
        message: "El número de documento no es válido para el tipo elegido.",
      });
    }
  });

export const esquemaCodigo = z.object({
  codigo: z
    .string()
    .transform((c) => c.replace(/\s/g, ""))
    .pipe(z.string().regex(/^\d{6}$/)),
});

const marca = z
  .literal("1")
  .transform(() => true)
  .catch(false);

/** Parámetros de `/cuenta/compras`. Uno mal formado se ignora. */
export const esquemaParametros = z.object({
  cursor: z.string().min(1).max(200).nullable().catch(null),
  codigo: marca,
  listo: marca,
});
