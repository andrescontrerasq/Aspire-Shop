"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Avisos, BOTON, CAMPO, Campo, ENLACE, propsDeCampo } from "@/componentes/cuenta/piezas";
import { ESTADO_CUENTA_INICIAL } from "@/cuentas/estado";
import {
  confirmarCodigoDeCanje,
  pedirCodigoDeCanje,
  quitarPuntosDelPedido,
} from "@/puntos/acciones-canje";
import { ESTADO_PEDIR_CANJE_INICIAL } from "@/puntos/estado";

/** Los montos ya vienen escritos en soles: aquí no se calcula nada. */
export type OpcionesDeCanje =
  /** Sin saldo que usar, sin inscripción, con el pago abierto o sin respuesta del ERP. */
  | { tipo: "nada" }
  | { tipo: "sin_vinculo" }
  | {
      tipo: "disponible";
      disponible: number;
      valor: string;
      minimo: number;
      multiplo: number;
      tope: number;
    }
  | { tipo: "aplicado"; puntos: number; descuento: string; total: string; editable: boolean };

const cifra = new Intl.NumberFormat("es-PE");

export function CanjeDePuntos({ numero, opciones }: { numero: string; opciones: OpcionesDeCanje }) {
  switch (opciones.tipo) {
    case "nada":
      return null;
    case "sin_vinculo":
      return (
        <p className="text-sm">
          ¿Tienes puntos?{" "}
          <Link href="/cuenta/puntos" prefetch={false} className={ENLACE}>
            Vincula tus compras
          </Link>{" "}
          para usarlos como descuento antes de pagar.
        </p>
      );
    case "aplicado":
      return <PuntosAplicados numero={numero} {...opciones} />;
    case "disponible":
      return <UsarPuntos numero={numero} {...opciones} />;
  }
}

function PuntosAplicados({
  numero,
  puntos,
  descuento,
  total,
  editable,
}: { numero: string } & Extract<OpcionesDeCanje, { tipo: "aplicado" }>) {
  const [estado, accion, enviando] = useActionState(quitarPuntosDelPedido, ESTADO_CUENTA_INICIAL);
  return (
    <section
      aria-label="Tus puntos en este pedido"
      className="flex flex-col gap-3 rounded-xl border-2 border-aspire-azul bg-white p-4"
    >
      <div role="status">
        <p>
          Usas {cifra.format(puntos)} puntos: <b>{descuento}</b> de descuento.
        </p>
        <p className="text-lg font-bold">Total a pagar: {total}</p>
      </div>
      <Avisos estado={estado} />
      {editable ? (
        <form action={accion}>
          <input type="hidden" name="numero" value={numero} />
          <button type="submit" disabled={enviando} className={`text-sm ${ENLACE}`}>
            {enviando ? "Quitando…" : "No usar mis puntos"}
          </button>
        </form>
      ) : null}
    </section>
  );
}

function UsarPuntos({
  numero,
  disponible,
  valor,
  minimo,
  multiplo,
  tope,
}: { numero: string } & Extract<OpcionesDeCanje, { tipo: "disponible" }>) {
  const [estado, accion, enviando] = useActionState(pedirCodigoDeCanje, ESTADO_PEDIR_CANJE_INICIAL);
  const [conCodigo, setConCodigo] = useState(false);
  return (
    <details className="rounded-xl border border-noche-4 bg-white p-4">
      <summary className={`w-fit cursor-pointer ${ENLACE}`}>
        Usar mis puntos ({cifra.format(disponible)} valen {valor})
      </summary>
      <div className="mt-4 flex flex-col gap-6">
        <form action={accion} className="flex flex-col gap-4" noValidate>
          <Avisos estado={estado} />
          <input type="hidden" name="numero" value={numero} />
          <Campo
            id="puntos"
            etiqueta="Puntos que quieres usar"
            error={estado.errores.puntos}
            ayuda={`Desde ${cifra.format(minimo)}, de ${multiplo} en ${multiplo}, y hasta el ${tope} % de los productos. Úsalos antes de abrir el pago: después el total ya no cambia.`}
          >
            <input
              {...propsDeCampo(estado, "puntos", true)}
              defaultValue={estado.valores.puntos ?? ""}
              inputMode="numeric"
              autoComplete="off"
              required
              maxLength={7}
              className={CAMPO}
            />
          </Campo>
          <button type="submit" disabled={enviando} className={BOTON}>
            {enviando ? "Enviando…" : estado.enviado ? "Enviar otro código" : "Enviarme un código"}
          </button>
        </form>
        {estado.enviado || conCodigo ? (
          <ConfirmarPuntos numero={numero} enviado={estado.enviado} />
        ) : (
          <button
            type="button"
            onClick={() => setConCodigo(true)}
            className={`self-start text-sm ${ENLACE}`}
          >
            Ya tengo un código
          </button>
        )}
      </div>
    </details>
  );
}

function ConfirmarPuntos({
  numero,
  enviado,
}: {
  numero: string;
  enviado: { correo: string; puntos: number; descuento: string } | null;
}) {
  const [estado, accion, enviando] = useActionState(confirmarCodigoDeCanje, ESTADO_CUENTA_INICIAL);
  return (
    <form action={accion} className="flex flex-col gap-4" noValidate>
      <p role="status" className="text-sm">
        {enviado
          ? `Enviamos un código a ${enviado.correo} para usar ${cifra.format(enviado.puntos)} puntos (${enviado.descuento} de descuento). Puede tardar un par de minutos en llegar y vence a los 10 minutos.`
          : "Usa el último código que te enviamos para este pedido. Vence a los 10 minutos."}
      </p>
      <Avisos estado={estado} />
      <input type="hidden" name="numero" value={numero} />
      <Campo id="codigo" etiqueta="Código de 6 dígitos" error={estado.errores.codigo}>
        <input
          {...propsDeCampo(estado, "codigo")}
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          maxLength={12}
          className={CAMPO}
        />
      </Campo>
      <button type="submit" disabled={enviando} className={BOTON}>
        {enviando ? "Aplicando…" : "Usar mis puntos"}
      </button>
    </form>
  );
}
