import { Dinero } from "@/dinero/dinero";
import type { ClienteCheckout } from "@/reconciliacion/cliente-erp";

// Lo que la clienta va a confirmar: precios, stock y envío que dice el ERP ahora mismo (regla de
// oro 2). La tienda solo suma para mostrar; al crear el pedido el ERP lo vuelve a calcular.

export type Cotizacion =
  | {
      estado: "listo";
      lineas: Array<{ sku_id: string; cantidad: number; precio_unitario_esperado: string }>;
      productos: Dinero;
      descuento: Dinero;
      envio: Dinero;
      total: Dinero;
      plazo: string | null;
    }
  | { estado: "no_disponible"; mensaje: string };

const SIN_ERP = "No podemos confirmar tu pedido ahora. Inténtalo de nuevo en unos minutos.";
const REVISA = "Revisa tu carrito: hay productos que ya no están disponibles.";

const no = (mensaje: string): Cotizacion => ({ estado: "no_disponible", mensaje });

export async function cotizarPedido({
  erp,
  lineas,
  cupon,
  ubigeo,
}: {
  erp: Pick<ClienteCheckout, "consultarDisponibilidad" | "cotizarEnvio">;
  lineas: ReadonlyArray<{ skuId: string; cantidad: number }>;
  cupon: string | null;
  ubigeo: string;
}): Promise<Cotizacion> {
  try {
    const stock = await erp.consultarDisponibilidad({
      lineas: lineas.map((l) => ({ sku_id: l.skuId, cantidad: l.cantidad })),
      ...(cupon ? { cupon } : {}),
    });
    if (!stock.ok) return no(`${stock.error.mensaje}. Revisa tu carrito.`);
    const porId = new Map(stock.datos.lineas.map((l) => [l.sku_id, l]));
    const confirmadas = [];
    const subtotales = [];
    for (const { skuId, cantidad } of lineas) {
      const del = porId.get(skuId);
      if (!del || del.nivel === "agotado") return no(REVISA);
      confirmadas.push({ sku_id: skuId, cantidad, precio_unitario_esperado: del.precio });
      subtotales.push(Dinero.desde(del.precio).multiplicar(cantidad));
    }
    if (!stock.datos.cabe_en_un_almacen) {
      return no(
        "Por stock, estos productos no pueden salir en un solo envío. Haz dos pedidos o cambia las cantidades en tu carrito.",
      );
    }
    const productos = Dinero.sumarTodos(subtotales);
    const descuento = Dinero.desde(stock.datos.cupon?.descuento ?? "0.00");
    const conCupon = productos.restar(descuento);

    const cotizado = await erp.cotizarEnvio({
      entrega: "despacho",
      ubigeo,
      total_productos: conCupon.aTexto(),
    });
    if (!cotizado.ok) return no(cotizado.error.mensaje);
    const envio =
      stock.datos.cupon?.tipo === "envio_gratis"
        ? Dinero.desde("0.00")
        : Dinero.desde(cotizado.datos.envio);
    return {
      estado: "listo",
      lineas: confirmadas,
      productos,
      descuento,
      envio,
      total: conCupon.sumar(envio),
      plazo: cotizado.datos.plazo?.texto ?? null,
    };
  } catch {
    return no(SIN_ERP);
  }
}
