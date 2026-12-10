"use client";

import { useActionState } from "react";
import { restablecer } from "@/cuentas/acciones";
import { LARGO_MINIMO } from "@/cuentas/contrasena";
import { ESTADO_CUENTA_INICIAL } from "@/cuentas/estado";
import { Avisos, BOTON, CAMPO, Campo, propsDeCampo } from "./piezas";

export function FormularioNuevaContrasena({ token }: { token: string }) {
  const [estado, accion, enviando] = useActionState(restablecer, ESTADO_CUENTA_INICIAL);

  return (
    <form action={accion} className="flex flex-col gap-5" noValidate>
      <Avisos estado={estado} />
      <input type="hidden" name="token" value={token} />
      <Campo
        id="nueva"
        etiqueta="Contraseña nueva"
        error={estado.errores.nueva}
        ayuda={`Mínimo ${LARGO_MINIMO} caracteres.`}
      >
        <input
          {...propsDeCampo(estado, "nueva", true)}
          type="password"
          autoComplete="new-password"
          required
          minLength={LARGO_MINIMO}
          maxLength={128}
          className={CAMPO}
        />
      </Campo>
      <Campo id="confirmar" etiqueta="Repite la contraseña" error={estado.errores.confirmar}>
        <input
          {...propsDeCampo(estado, "confirmar")}
          type="password"
          autoComplete="new-password"
          required
          maxLength={128}
          className={CAMPO}
        />
      </Campo>
      <button type="submit" disabled={enviando} className={BOTON}>
        {enviando ? "Guardando…" : "Guardar contraseña"}
      </button>
    </form>
  );
}
