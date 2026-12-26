import { z } from "zod";
import { MAX_LINEAS, MAX_POR_LINEA } from "@/carrito/carrito";
import { esDocumentoValido } from "@/cuentas/documento";
import { Monto, Uuid } from "../../contratos/esquemas";

// Formulario del pedido. Entrada externa: se valida todo y se descartan los campos desconocidos. La
// cuenta nunca viene de aquí: sale de la sesión.

export const TIPOS_DOCUMENTO_PEDIDO = ["dni", "ce", "ruc"] as const;

/** Las líneas y precios que la clienta vio en pantalla. El ERP los compara con los suyos. */
const lineas = z
  .string()
  .max(8000)
  .transform((texto, ctx): unknown => {
    try {
      return JSON.parse(texto);
    } catch {
      ctx.addIssue({ code: "custom", message: "Vuelve a cargar la página." });
      return z.NEVER;
    }
  })
  .pipe(
    z
      .array(z.tuple([Uuid, z.number().int().min(1).max(MAX_POR_LINEA), Monto]))
      .min(1)
      .max(MAX_LINEAS),
  )
  .transform((filas) =>
    filas.map(([sku_id, cantidad, precio_unitario_esperado]) => ({
      sku_id,
      cantidad,
      precio_unitario_esperado,
    })),
  );

export const esquemaPedido = z
  .object({
    direccion: z.uuid(),
    nombre: z.string().trim().min(2).max(120),
    tipoDocumento: z.enum(TIPOS_DOCUMENTO_PEDIDO),
    numeroDocumento: z.string().transform((v) => v.replace(/[\s-]/g, "")),
    comprobante: z.enum(["boleta", "factura"]),
    razonSocial: z.string().trim().max(200).default(""),
    consentimiento: z.literal("on", { error: "Debes aceptar para hacer el pedido." }),
    lineas,
    envio: Monto,
    total: Monto,
    cupon: z
      .string()
      .max(40)
      .default("")
      .transform((v) => v || undefined),
  })
  .superRefine((d, ctx) => {
    const valido =
      d.tipoDocumento === "ce"
        ? /^[A-Za-z0-9]{9,12}$/.test(d.numeroDocumento)
        : esDocumentoValido(d.tipoDocumento, d.numeroDocumento);
    if (!valido) {
      ctx.addIssue({
        code: "custom",
        path: ["numeroDocumento"],
        message: "El número de documento no es válido para el tipo elegido.",
      });
    }
    if (d.comprobante !== "factura") return;
    if (d.tipoDocumento !== "ruc") {
      ctx.addIssue({
        code: "custom",
        path: ["comprobante"],
        message: "La factura exige el RUC: elige RUC como tipo de documento.",
      });
    } else if (d.razonSocial === "") {
      ctx.addIssue({ code: "custom", path: ["razonSocial"], message: "Escribe la razón social." });
    }
  });

export type FormularioValido = z.infer<typeof esquemaPedido>;

/** Un mensaje por campo. Los campos que la clienta no escribe piden recargar. */
export function erroresDePedido(error: z.ZodError): Record<string, string> {
  const propios = new Set(["comprobante", "razonSocial", "numeroDocumento", "consentimiento"]);
  const errores: Record<string, string> = {};
  for (const problema of error.issues) {
    const campo = String(problema.path[0] ?? "general");
    errores[campo] ??= propios.has(campo)
      ? problema.message
      : ["lineas", "envio", "total", "cupon", "direccion"].includes(campo)
        ? "Vuelve a cargar la página e inténtalo de nuevo."
        : "Revisa este campo.";
  }
  return errores;
}
