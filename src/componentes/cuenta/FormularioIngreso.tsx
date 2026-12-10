"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ingresar } from "@/cuentas/acciones";
import { ESTADO_CUENTA_INICIAL } from "@/cuentas/estado";
import { Avisos, BOTON, CAMPO, Campo, ENLACE, propsDeCampo } from "./piezas";

export function FormularioIngreso() {
  const [estado, accion, enviando] = useActionState(ingresar, ESTADO_CUENTA_INICIAL);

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
      <Campo id="contrasena" etiqueta="Contraseña" error={estado.errores.contrasena}>
        <input
          {...propsDeCampo(estado, "contrasena")}
          type="password"
          autoComplete="current-password"
          required
          maxLength={128}
          className={CAMPO}
        />
      </Campo>
      <button type="submit" disabled={enviando} className={BOTON}>
        {enviando ? "Ingresando…" : "Ingresar"}
      </button>
      <p className="flex flex-col gap-2 text-sm text-noche-4">
        <Link href="/cuenta/olvide-mi-contrasena" prefetch={false} className={ENLACE}>
          Olvidé mi contraseña
        </Link>
        <span>
          ¿Aún no tienes cuenta?{" "}
          <Link href="/cuenta/registrarse" prefetch={false} className={ENLACE}>
            Crea una
          </Link>
        </span>
      </p>
    </form>
  );
}
