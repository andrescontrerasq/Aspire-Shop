import { Dinero } from "@/dinero/dinero";
import type { ClienteCheckout, RespuestaDisponibilidad } from "@/reconciliacion/cliente-erp";
import type { CarritoResuelto, LineaResuelta } from "./carrito";

// Cupón en el carrito (spec tienda.md, secciones 5.2 y 9.4). El ERP valida el código y calcula
// precios y descuento; la tienda solo resta para mostrar el total (regla de oro 2). No reserva usos.

const CODIGO = /^[\p{L}\p{N}_-]{1,40}$/u;

export function normalizarCupon(texto: string | undefined): string | null {
  const codigo = texto?.trim().toUpperCase() ?? "";
  return CODIGO.test(codigo) ? codigo : null;
}

export type LineaConCupon = {
  subtotal: Dinero;
  descuento: Dinero;
  participa: boolean;
  agotado: boolean;
};

export type ResumenCupon =
  | {
      estado: "aplicado";
      codigo: string;
      /** Por código de SKU. */
      lineas: ReadonlyMap<string, LineaConCupon>;
      subtotal: Dinero;
      descuento: Dinero;
      total: Dinero;
      /** El ERP lo aplica al crear el pedido. */
      envioGratis: boolean;
      cabeEnUnAlmacen: boolean;
    }
  | { estado: "rechazado" | "no_verificado"; codigo: string; mensaje: string };

export const MENSAJE_SIN_VERIFICAR =
  "No pudimos revisar tu cupón ahora. Inténtalo de nuevo en unos minutos.";
export const MENSAJE_DEMASIADOS_INTENTOS =
  "Demasiados intentos con cupones. Espera un minuto y vuelve a probar.";

function aplicar(
  codigo: string,
  comprables: readonly LineaResuelta[],
  datos: RespuestaDisponibilidad,
): ResumenCupon {
  const porId = new Map(datos.lineas.map((linea) => [linea.sku_id, linea]));
  const lineas = new Map<string, LineaConCupon>();
  for (const { sku, cantidad } of comprables) {
    const del = porId.get(sku.id);
    if (!del) return { estado: "no_verificado", codigo, mensaje: MENSAJE_SIN_VERIFICAR };
    lineas.set(sku.codigo, {
      subtotal: Dinero.desde(del.precio).multiplicar(cantidad),
      descuento: Dinero.desde(del.descuento ?? "0.00"),
      participa: del.participa_cupon ?? false,
      agotado: del.nivel === "agotado",
    });
  }
  if (!datos.cupon) return { estado: "no_verificado", codigo, mensaje: MENSAJE_SIN_VERIFICAR };

  const subtotal = Dinero.sumarTodos(
    [...lineas.values()].filter((l) => !l.agotado).map((l) => l.subtotal),
  );
  const descuento = Dinero.desde(datos.cupon.descuento);
  return {
    estado: "aplicado",
    codigo,
    lineas,
    subtotal,
    descuento,
    total: subtotal.restar(descuento),
    envioGratis: datos.cupon.tipo === "envio_gratis",
    cabeEnUnAlmacen: datos.cabe_en_un_almacen,
  };
}

/** null si el carrito no tiene nada que se pueda comprar. Nunca lanza por una falla del ERP. */
export async function consultarCupon({
  carrito,
  codigo,
  cliente,
  permitido,
}: {
  carrito: CarritoResuelto;
  codigo: string;
  cliente: Pick<ClienteCheckout, "consultarDisponibilidad"> | null;
  /** False si la IP superó el límite de intentos. */
  permitido: boolean;
}): Promise<ResumenCupon | null> {
  const comprables = carrito.lineas.filter((linea) => linea.disponible);
  if (comprables.length === 0) return null;
  if (!permitido) return { estado: "no_verificado", codigo, mensaje: MENSAJE_DEMASIADOS_INTENTOS };
  if (!cliente) return { estado: "no_verificado", codigo, mensaje: MENSAJE_SIN_VERIFICAR };

  try {
    const resultado = await cliente.consultarDisponibilidad({
      lineas: comprables.map(({ sku, cantidad }) => ({ sku_id: sku.id, cantidad })),
      cupon: codigo,
    });
    if (resultado.ok) return aplicar(codigo, comprables, resultado.datos);
    return { estado: "rechazado", codigo, mensaje: resultado.error.mensaje };
  } catch {
    // Sin detalle en el registro: el ERP ya registra sus fallas y aquí no hay nada que guardar.
    return { estado: "no_verificado", codigo, mensaje: MENSAJE_SIN_VERIFICAR };
  }
}

const CODIGO_MAL_ESCRITO = "Ese código no es válido. Usa solo letras, números y guiones.";

/** Lo que se lee bajo el campo del cupón. Un código mal escrito no reemplaza al anterior. */
export function avisoDeCupon(cupon: ResumenCupon | null, codigoInvalido: boolean): string {
  const aplicado = cupon?.estado === "aplicado" ? cupon.codigo : null;
  if (codigoInvalido) {
    return aplicado
      ? `${CODIGO_MAL_ESCRITO} Sigue aplicado el cupón ${aplicado}.`
      : CODIGO_MAL_ESCRITO;
  }
  if (aplicado) return `Cupón ${aplicado} aplicado.`;
  return cupon && cupon.estado !== "aplicado" ? cupon.mensaje : "";
}
