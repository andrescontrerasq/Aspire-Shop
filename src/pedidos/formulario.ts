import { z } from "zod";
import { MAX_LINEAS, MAX_POR_LINEA } from "@/carrito/carrito";
import { esDocumentoValido } from "@/cuentas/documento";
import { normalizarTelefono } from "@/cuentas/telefono";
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
    entrega: z.enum(["despacho", "recojo"]),
    direccion: z.string().max(40).default(""),
    tienda: z.string().max(40).default(""),
    telefono: z.string().max(30).default(""),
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
    // El ERP cobraría sin poder emitirla: le falta la dirección (docs/pendientes-erp.md).
    if (d.entrega === "recojo") {
      ctx.addIssue({
        code: "custom",
        path: ["comprobante"],
        message: "El recojo en tienda solo sale con boleta. Revisa tu pedido y vuelve a enviarlo.",
      });
      return;
    }
    if (d.tipoDocumento !== "ruc") {
      ctx.addIssue({
        code: "custom",
        path: ["comprobante"],
        message: "La factura exige el RUC: elige RUC como tipo de documento.",
      });
    } else if (d.razonSocial === "") {
      ctx.addIssue({ code: "custom", path: ["razonSocial"], message: "Escribe la razón social." });
    }
  })
  .transform(({ entrega, direccion, tienda, telefono, ...resto }, ctx) => {
    if (entrega === "despacho") {
      const id = z.uuid().safeParse(direccion);
      if (id.success) return { ...resto, entrega: { tipo: entrega, direccion: id.data } };
      ctx.addIssue({ code: "custom", path: ["direccion"], message: "Elige una dirección." });
      return z.NEVER;
    }
    // En un despacho el celular sale de la dirección guardada; un recojo no tiene.
    const local = Uuid.safeParse(tienda);
    const celular = normalizarTelefono(telefono);
    if (!local.success) {
      ctx.addIssue({ code: "custom", path: ["tienda"], message: "Elige una tienda." });
    }
    if (!celular) {
      const message = "Escribe un celular peruano de 9 dígitos.";
      ctx.addIssue({ code: "custom", path: ["telefono"], message });
    }
    if (!local.success || !celular) return z.NEVER;
    return { ...resto, entrega: { tipo: entrega, local: local.data, telefono: celular } };
  });

export type FormularioValido = z.infer<typeof esquemaPedido>;

/** Un mensaje por campo. Los campos que la clienta no escribe piden recargar. */
export function erroresDePedido(error: z.ZodError): Record<string, string> {
  const propios = new Set([
    "comprobante",
    "razonSocial",
    "numeroDocumento",
    "consentimiento",
    "telefono",
  ]);
  const errores: Record<string, string> = {};
  for (const problema of error.issues) {
    const campo = String(problema.path[0] ?? "general");
    errores[campo] ??= propios.has(campo)
      ? problema.message
      : ["lineas", "envio", "total", "cupon", "entrega", "direccion", "tienda"].includes(campo)
        ? "Vuelve a cargar la página e inténtalo de nuevo."
        : "Revisa este campo.";
  }
  return errores;
}
