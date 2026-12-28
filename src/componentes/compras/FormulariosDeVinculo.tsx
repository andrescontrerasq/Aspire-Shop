"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Avisos, BOTON, CAMPO, Campo, ENLACE, propsDeCampo } from "@/componentes/cuenta/piezas";
import {
  confirmarCodigoDeCompras,
  desvincularCompras,
  pedirCodigoDeCompras,
} from "@/compras/acciones";
import { ESTADO_PEDIR_INICIAL } from "@/compras/estado";
import { ESTADO_CUENTA_INICIAL } from "@/cuentas/estado";

export function FormularioVincular({
  documento,
  conCodigo,
}: {
  documento: { tipo: "dni" | "ruc"; numero: string } | null;
  /** La clienta dijo que ya tiene un código (recargó la página o volvió más tarde). */
  conCodigo: boolean;
}) {
  const [estado, accion, enviando] = useActionState(pedirCodigoDeCompras, ESTADO_PEDIR_INICIAL);
  return (
    <div className="flex flex-col gap-10">
      <form action={accion} className="flex flex-col gap-4" noValidate>
        <Avisos estado={estado} />
        <Campo id="tipoDocumento" etiqueta="Tipo de documento" error={estado.errores.tipoDocumento}>
          <select
            // React restablece el formulario al terminar la acción: la clave conserva lo elegido.
            key={estado.valores.tipoDocumento}
            {...propsDeCampo(estado, "tipoDocumento")}
            defaultValue={estado.valores.tipoDocumento ?? documento?.tipo ?? "dni"}
            className={CAMPO}
          >
            <option value="dni">DNI</option>
            <option value="ce">Carné de extranjería</option>
            <option value="ruc">RUC</option>
          </select>
        </Campo>
        <Campo
          id="numeroDocumento"
          etiqueta="Número de documento"
          error={estado.errores.numeroDocumento}
          ayuda="El que diste al comprar. Aquí solo lo usamos para buscar tus compras."
        >
          <input
            {...propsDeCampo(estado, "numeroDocumento", true)}
            defaultValue={estado.valores.numeroDocumento ?? documento?.numero ?? ""}
            autoComplete="off"
            required
            maxLength={20}
            className={CAMPO}
          />
        </Campo>
        <button type="submit" disabled={enviando} className={BOTON}>
          {enviando ? "Enviando…" : estado.enviadoA ? "Enviar otro código" : "Enviarme un código"}
        </button>
      </form>
      {estado.enviadoA || conCodigo ? (
        <FormularioCodigo enviadoA={estado.enviadoA} />
      ) : (
        <p className="text-sm">
          <Link href="/cuenta/compras?codigo=1" prefetch={false} className={ENLACE}>
            Ya tengo un código
          </Link>
        </p>
      )}
    </div>
  );
}

function FormularioCodigo({ enviadoA }: { enviadoA: string | null }) {
  const [estado, accion, enviando] = useActionState(
    confirmarCodigoDeCompras,
    ESTADO_CUENTA_INICIAL,
  );
  return (
    <section aria-labelledby="titulo-codigo" className="flex flex-col gap-4">
      <h2 id="titulo-codigo" className="font-display text-xl font-bold text-aspire-azul">
        Escribe tu código
      </h2>
      <p role="status" className="text-sm text-aspire-noche">
        {enviadoA
          ? `Enviamos un código a ${enviadoA}. Puede tardar un par de minutos en llegar y vence a los 10 minutos.`
          : "Usa el último código que te enviamos. Vence a los 10 minutos."}
      </p>
      <form action={accion} className="flex flex-col gap-4" noValidate>
        <Avisos estado={estado} />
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
          {enviando ? "Revisando…" : "Ver mis compras"}
        </button>
      </form>
    </section>
  );
}

export function Desvincular() {
  const [estado, accion, enviando] = useActionState(desvincularCompras, ESTADO_CUENTA_INICIAL);
  return (
    <details className="text-sm text-aspire-noche">
      <summary className={`w-fit cursor-pointer ${ENLACE}`}>Dejar de ver mis compras aquí</summary>
      <form action={accion} className="mt-4 flex flex-col gap-4">
        <Avisos estado={estado} />
        <p>
          Quitaremos tu historial y tus puntos de esta cuenta. No se borra ninguna compra ni ningún
          punto, y puedes volver a verlos con un código nuevo.
        </p>
        <button type="submit" disabled={enviando} className={BOTON}>
          {enviando ? "Quitando…" : "Sí, dejar de verlas"}
        </button>
      </form>
    </details>
  );
}
