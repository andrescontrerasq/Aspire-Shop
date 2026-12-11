"use client";

import { useActionState } from "react";
import { eliminarCuenta } from "@/cuentas/acciones-cuenta";
import { ESTADO_CUENTA_INICIAL } from "@/cuentas/estado";
import { Avisos, CAMPO, Campo, propsDeCampo } from "./piezas";

export function FormularioEliminarCuenta() {
  const [estado, accion, enviando] = useActionState(eliminarCuenta, ESTADO_CUENTA_INICIAL);
  return (
    <form action={accion} className="flex flex-col gap-4" noValidate>
      <Avisos estado={estado} />
      <Campo id="contrasena" etiqueta="Tu contraseña" error={estado.errores.contrasena}>
        <input
          {...propsDeCampo(estado, "contrasena")}
          type="password"
          autoComplete="current-password"
          required
          maxLength={128}
          className={CAMPO}
        />
      </Campo>
      <button
        type="submit"
        disabled={enviando}
        className="inline-flex h-12 items-center justify-center self-start rounded-full bg-red-700 px-8 text-base font-bold text-white hover:bg-red-800 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {enviando ? "Eliminando…" : "Eliminar mi cuenta"}
      </button>
    </form>
  );
}
