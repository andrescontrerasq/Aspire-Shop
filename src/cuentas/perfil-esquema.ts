import { z } from "zod";
import { esDocumentoValido, normalizarDocumento, TIPOS_DOCUMENTO_CLIENTE } from "./documento";

// Formularios del perfil de la cuenta. Entrada externa: se valida todo y se descartan los campos
// desconocidos (el id de la cliente nunca viene del formulario).

export const esquemaNombre = z.object({
  nombre: z.string().trim().min(2).max(120),
});

export const esquemaDocumentoCliente = z
  .object({
    tipoDocumento: z.enum(TIPOS_DOCUMENTO_CLIENTE),
    numeroDocumento: z.string().transform(normalizarDocumento),
  })
  .superRefine((d, ctx) => {
    if (!esDocumentoValido(d.tipoDocumento, d.numeroDocumento)) {
      ctx.addIssue({
        code: "custom",
        path: ["numeroDocumento"],
        message: "El número de documento no es válido para el tipo elegido.",
      });
    }
  });

export const esquemaConsentimientoContacto = z.object({
  aceptaContacto: z
    .string()
    .optional()
    .transform((v) => v === "on"),
});
