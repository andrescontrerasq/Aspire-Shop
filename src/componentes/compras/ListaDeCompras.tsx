import type { PaginaCompras } from "@/reconciliacion/cliente-erp";
import { Dinero } from "@/dinero/dinero";

type Compra = PaginaCompras["compras"][number];
type Producto = { producto: string; talla: string | null; color: string | null };

const FECHA = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const fecha = (iso: string) => FECHA.format(new Date(iso));
const soles = (monto: string) => Dinero.desde(monto).formatearSoles();

const lugar = ({ canal, local }: Compra) =>
  canal === "web" ? "Tienda web" : canal === "chat" ? `Por mensaje · ${local}` : local;

const detalle = ({ talla, color }: Producto) =>
  [talla ? `Talla ${talla}` : null, color].filter(Boolean).join(" · ");

function Descripcion({ linea, cantidad }: { linea: Producto; cantidad: number }) {
  return (
    <span>
      <span className="block font-bold">
        {cantidad > 1 ? `${cantidad} × ` : ""}
        {linea.producto}
      </span>
      {detalle(linea) ? <span className="block text-noche-4">{detalle(linea)}</span> : null}
    </span>
  );
}

/** Montos y estados tal como los manda el ERP: la tienda no calcula ninguno. */
export function ListaDeCompras({ compras }: { compras: PaginaCompras["compras"] }) {
  return (
    <ul className="flex flex-col gap-4">
      {compras.map((compra, i) => (
        <li
          key={compra.comprobante?.numero ?? `${compra.fecha}-${i}`}
          className="rounded-xl border border-noche-4 bg-white p-4 text-sm text-aspire-noche"
        >
          <h2 className="font-display text-lg font-bold text-aspire-azul">{fecha(compra.fecha)}</h2>
          <p className="text-noche-4">
            {lugar(compra)}
            {compra.pedido ? ` · Pedido ${compra.pedido}` : ""}
          </p>
          <p className="text-noche-4">
            {compra.comprobante
              ? `${compra.comprobante.tipo === "factura" ? "Factura" : "Boleta"} ${compra.comprobante.numero}`
              : "Comprobante aún no disponible"}
          </p>
          {compra.estado === "anulado" ? (
            <p className="mt-2 font-bold text-red-700">Compra anulada</p>
          ) : null}
          <ul className="mt-3 flex flex-col gap-3 border-t border-noche-4/30 pt-3">
            {compra.lineas.map((linea, j) => (
              <li key={j} className="flex justify-between gap-4">
                <span>
                  <Descripcion linea={linea} cantidad={linea.cantidad} />
                  {linea.cantidad > 1 ? (
                    <span className="block text-noche-4">
                      {soles(linea.precio_unitario)} cada uno
                    </span>
                  ) : null}
                  {Dinero.desde(linea.descuento).esCero() ? null : (
                    <span className="block text-noche-4">Descuento {soles(linea.descuento)}</span>
                  )}
                </span>
                <span className="shrink-0">{soles(linea.total)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 flex justify-between gap-4 border-t border-noche-4/30 pt-3 text-base font-bold">
            <span>Total</span> <span>{soles(compra.total)}</span>
          </p>
          {compra.notas_credito.map((nota, j) => (
            <div key={j} className="mt-3 rounded-lg border border-aspire-azul p-3">
              <p className="flex justify-between gap-4 font-bold">
                <span>Devolución del {fecha(nota.fecha)}</span>
                <span className="shrink-0">{soles(nota.monto)}</span>
              </p>
              {nota.numero ? <p className="text-noche-4">Nota de crédito {nota.numero}</p> : null}
              {nota.lineas.length > 0 ? (
                <ul className="mt-2 flex flex-col gap-2">
                  {nota.lineas.map((linea, k) => (
                    <li key={k} className="flex justify-between gap-4">
                      <Descripcion linea={linea} cantidad={linea.cantidad} />
                      <span className="shrink-0">{soles(linea.total)}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))}
        </li>
      ))}
    </ul>
  );
}
