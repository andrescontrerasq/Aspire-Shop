"use client";

import { useActionState } from "react";
import { cancelarPedido } from "@/pedidos/acciones";
import { ESTADO_PEDIDO_INICIAL } from "@/pedidos/estado";
import { ENLACE } from "@/componentes/cuenta/piezas";
import { CanjeDePuntos, type OpcionesDeCanje } from "@/componentes/puntos/CanjeDePuntos";
import { PagoDelPedido } from "./PagoDelPedido";

const HORA = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  hour: "2-digit",
  minute: "2-digit",
});

export function PedidoReservado({
  numero,
  venceEn,
  puntos,
}: {
  numero: string;
  venceEn: Date;
  puntos: OpcionesDeCanje;
}) {
  const [estado, accion, enviando] = useActionState(cancelarPedido, ESTADO_PEDIDO_INICIAL);
  return (
    <div className="flex flex-col gap-4 text-aspire-noche">
      <p className="text-lg font-bold">Pedido {numero} reservado</p>
      <p>Guardamos tus productos hasta las {HORA.format(venceEn)}</p>
      <CanjeDePuntos numero={numero} opciones={puntos} />
      <PagoDelPedido numero={numero} />
      {estado.general ? (
        <p role="alert" className="font-bold text-red-700">
          {estado.general}
        </p>
      ) : null}
      <form action={accion}>
        <input type="hidden" name="numero" value={numero} />
        <button type="submit" disabled={enviando} className={ENLACE}>
          {enviando ? "Cancelando…" : "Cancelar pedido"}
        </button>
      </form>
    </div>
  );
}
