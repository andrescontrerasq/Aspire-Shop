"use client";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import { BOTON, ENLACE } from "@/componentes/cuenta/piezas";
import { abrirPago, enviarRespuestaDePago } from "@/pedidos/acciones-pago";
import type { EstadoFormulario, EstadoRespuesta } from "@/pedidos/estado-pago";
import type { RespuestasSimuladas } from "@/pedidos/simulador";

type Respuesta = RespuestasSimuladas["aprobada"];

const AVISO_FORMULARIO: Record<Exclude<EstadoFormulario["estado"], "simulador">, string> = {
  vencido: "La reserva venció. Vuelve a tu carrito para pedir de nuevo.",
  cancelado: "Este pedido se canceló.",
  no_encontrado: "No encontramos ese pedido.",
  sin_respuesta: "No pudimos abrir el pago. Inténtalo de nuevo.",
  limite: "Demasiados intentos. Espera un minuto y vuelve a probar.",
  no_disponible: "El pago en línea no está disponible ahora.",
  canje_en_curso: "Estamos terminando de aplicar tus puntos. Espera un momento y vuelve a probar.",
};

const AVISO_RESPUESTA: Record<EstadoRespuesta, string> = {
  rechazado: "El pago fue rechazado. Tu pedido sigue reservado: puedes intentarlo otra vez.",
  invalido:
    "No pudimos validar la respuesta del pago. Si ves un cargo, no pagues otra vez y escríbenos.",
  no_encontrado: "No encontramos ese pedido.",
  sin_respuesta:
    "No sabemos si se registró tu pago. No pagues otra vez: vuelve a enviar la confirmación.",
};

/** La conexión con la tienda se cortó: no se sabe qué pasó. Las redirecciones de Next siguen. */
function sinConexion(error: unknown): "sin_respuesta" {
  unstable_rethrow(error);
  return "sin_respuesta";
}

export function PagoDelPedido({ numero }: { numero: string }) {
  const [formulario, setFormulario] = useState<EstadoFormulario | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  /** La respuesta que el ERP no llegó a contestar: se reenvía la misma, sin volver a pagar. */
  const [pendiente, setPendiente] = useState<Respuesta | null>(null);
  const [ocupado, iniciar] = useTransition();

  const abrir = () =>
    iniciar(async () => {
      setAviso(null);
      const nuevo = await abrirPago(numero).catch((e) => ({ estado: sinConexion(e) }));
      setFormulario(nuevo);
      if (nuevo.estado !== "simulador") setAviso(AVISO_FORMULARIO[nuevo.estado]);
    });

  const enviar = (respuesta: Respuesta) =>
    iniciar(async () => {
      setAviso(null);
      const estado = await enviarRespuestaDePago(numero, respuesta).catch(sinConexion);
      setPendiente(estado === "sin_respuesta" ? respuesta : null);
      setFormulario(null);
      setAviso(AVISO_RESPUESTA[estado]);
    });

  const cerrado = formulario?.estado === "vencido" || formulario?.estado === "cancelado";
  return (
    <div className="flex flex-col gap-4">
      {aviso ? (
        <p role="alert" className="rounded-xl border-2 border-red-700 bg-white p-4 text-sm">
          {aviso}
        </p>
      ) : null}
      {pendiente ? (
        <button
          type="button"
          disabled={ocupado}
          onClick={() => enviar(pendiente)}
          className={BOTON}
        >
          {ocupado ? "Enviando…" : "Reenviar confirmación"}
        </button>
      ) : formulario?.estado === "simulador" ? (
        <section
          aria-labelledby="titulo-simulador"
          className="flex flex-col gap-3 rounded-xl border-2 border-dashed border-aspire-azul bg-white p-4"
        >
          <h2 id="titulo-simulador" className="text-lg font-bold text-aspire-azul">
            Pago simulado
          </h2>
          <p className="text-sm">
            Solo para pruebas: no se cobra nada. Total del pedido: <b>{formulario.monto}</b>
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={ocupado}
              onClick={() => enviar(formulario.respuestas.aprobada)}
              className={BOTON}
            >
              Simular pago aprobado
            </button>
            <button
              type="button"
              disabled={ocupado}
              onClick={() => enviar(formulario.respuestas.rechazada)}
              className={BOTON}
            >
              Simular pago rechazado
            </button>
          </div>
        </section>
      ) : cerrado ? (
        <Link href="/carrito" prefetch={false} className={ENLACE}>
          Volver al carrito
        </Link>
      ) : (
        <button type="button" disabled={ocupado} onClick={abrir} className={BOTON}>
          {ocupado ? "Abriendo el pago…" : "Pagar"}
        </button>
      )}
    </div>
  );
}
