import { z } from "zod";
import { Dinero } from "@/dinero/dinero";
import { esRucValido } from "@/legal/ruc";

// Libro de Reclamaciones virtual (Código de Protección y Defensa del Consumidor). Entrada externa:
// se valida todo (regla 6). Los campos desconocidos se descartan.

const texto = (min: number, max: number) => z.string().trim().min(min).max(max);

// Los formularios HTML mandan "" para un campo vacío.
const opcional = <T extends z.ZodType>(esquema: T) =>
  z
    .preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
      esquema.optional(),
    )
    .transform((v) => v ?? null);

const DOCUMENTOS = {
  dni: (n: string) => /^\d{8}$/.test(n),
  ce: (n: string) => /^[A-Za-z0-9]{9,12}$/.test(n),
  ruc: esRucValido,
  pasaporte: (n: string) => /^[A-Za-z0-9]{6,12}$/.test(n),
} as const;

export const TIPOS_DOCUMENTO = ["dni", "ce", "ruc", "pasaporte"] as const;

const monto = z
  .string()
  .trim()
  .regex(/^\d{1,10}(\.\d{1,2})?$/, "Escribe un importe en soles, por ejemplo 120.50")
  .transform((t) => Dinero.desde(t));

export const esquemaReclamo = z
  .object({
    tipoDocumento: z.enum(TIPOS_DOCUMENTO),
    numeroDocumento: z.string().trim(),
    nombre: texto(2, 120),
    domicilio: texto(5, 200),
    telefono: opcional(
      z
        .string()
        .trim()
        .regex(/^\+?\d[\d ]{6,14}$/, "Teléfono inválido"),
    ),
    correo: z.email().max(120),
    esMenor: z
      .string()
      .optional()
      .transform((v) => v === "on"),
    nombreApoderado: opcional(texto(2, 120)),
    tipoBien: z.enum(["producto", "servicio"]),
    descripcionBien: texto(3, 200),
    numeroPedido: opcional(texto(1, 40)),
    montoReclamado: opcional(monto),
    tipo: z.enum(["reclamo", "queja"]),
    detalle: texto(10, 2000),
    pedidoConsumidor: texto(5, 1000),
    consentimiento: z.literal("on", {
      error: "Debes aceptar el tratamiento de tus datos personales para enviar el reclamo.",
    }),
  })
  .superRefine((d, ctx) => {
    if (!DOCUMENTOS[d.tipoDocumento](d.numeroDocumento)) {
      ctx.addIssue({
        code: "custom",
        path: ["numeroDocumento"],
        message: "El número de documento no es válido para el tipo elegido.",
      });
    }
    if (d.esMenor && !d.nombreApoderado) {
      ctx.addIssue({
        code: "custom",
        path: ["nombreApoderado"],
        message: "Indica el nombre del padre, madre o apoderado.",
      });
    }
  })
  .transform((d) => ({ ...d, nombreApoderado: d.esMenor ? d.nombreApoderado : null }));

export type DatosReclamo = z.output<typeof esquemaReclamo>;
