"use client";

import Link from "next/link";
import { useActionState } from "react";
import { pedirRecuperacion } from "@/cuentas/acciones";
import { ESTADO_CUENTA_INICIAL } from "@/cuentas/estado";
import { Avisos, BOTON, CAMPO, Campo, ENLACE, propsDeCampo } from "./piezas";

export function FormularioRecuperacion() {
  const [estado, accion, enviando] = useActionState(pedirRecuperacion, ESTADO_CUENTA_INICIAL);

  return (
    <form action={accion} className="flex flex-col gap-5" noValidate>
      <Avisos estado={estado} />
      <Campo id="correo" etiqueta="Correo electrónico" error={estado.errores.correo}>
        <input
          {...propsDeCampo(estado, "correo")}
          type="email"
          defaultValue={estado.valores.correo ?? ""}
          autoComplete="email"
          required
          maxLength={120}
          className={CAMPO}
        />
      </Campo>
      <button type="submit" disabled={enviando} className={BOTON}>
        {enviando ? "Enviando…" : "Enviar enlace"}
      </button>
      <p className="text-sm text-noche-4">
        <Link href="/cuenta/ingresar" prefetch={false} className={ENLACE}>
          Volver a ingresar
        </Link>
      </p>
    </form>
  );
}
