"use client";

import Link from "next/link";
import { useActionState } from "react";
import { registrar } from "@/cuentas/acciones";
import { ESTADO_CUENTA_INICIAL } from "@/cuentas/estado";
import { LARGO_MINIMO } from "@/cuentas/contrasena";
import { Avisos, BOTON, CAMPO, Campo, ENLACE, propsDeCampo } from "./piezas";

export function FormularioRegistro() {
  const [estado, accion, enviando] = useActionState(registrar, ESTADO_CUENTA_INICIAL);
  const v = (campo: string) => estado.valores[campo] ?? "";

  return (
    <form action={accion} className="flex flex-col gap-5" noValidate>
      <Avisos estado={estado} />
      <Campo id="nombre" etiqueta="Nombre" error={estado.errores.nombre}>
        <input
          {...propsDeCampo(estado, "nombre")}
          defaultValue={v("nombre")}
          autoComplete="name"
          required
          maxLength={120}
          className={CAMPO}
        />
      </Campo>
      <Campo id="correo" etiqueta="Correo electrónico" error={estado.errores.correo}>
        <input
          {...propsDeCampo(estado, "correo")}
          type="email"
          defaultValue={v("correo")}
          autoComplete="email"
          required
          maxLength={120}
          className={CAMPO}
        />
      </Campo>
      <Campo
        id="contrasena"
        etiqueta="Contraseña"
        error={estado.errores.contrasena}
        ayuda={`Mínimo ${LARGO_MINIMO} caracteres. Una frase fácil de recordar funciona bien.`}
      >
        <input
          {...propsDeCampo(estado, "contrasena", true)}
          type="password"
          autoComplete="new-password"
          required
          minLength={LARGO_MINIMO}
          maxLength={128}
          className={CAMPO}
        />
      </Campo>

      <div className="flex flex-col gap-2">
        <label className="flex items-start gap-3 text-sm text-aspire-noche">
          <input
            type="checkbox"
            name="aceptaPrivacidad"
            required
            aria-invalid={estado.errores.aceptaPrivacidad ? true : undefined}
            className="mt-1 size-5"
          />
          <span>
            Acepto la{" "}
            <Link href="/privacidad" prefetch={false} className="font-bold underline">
              política de privacidad
            </Link>{" "}
            y el tratamiento de mis datos para crear y usar mi cuenta.
          </span>
        </label>
        <label className="flex items-start gap-3 text-sm text-aspire-noche">
          <input type="checkbox" name="aceptaContacto" className="mt-1 size-5" />
          <span>
            Quiero recibir ofertas y novedades por correo (opcional). Puedo cambiarlo cuando quiera.
          </span>
        </label>
      </div>

      <button type="submit" disabled={enviando} className={BOTON}>
        {enviando ? "Creando tu cuenta…" : "Crear cuenta"}
      </button>
      <p className="text-sm text-noche-4">
        ¿Ya tienes una cuenta?{" "}
        <Link href="/cuenta/ingresar" prefetch={false} className={ENLACE}>
          Ingresa
        </Link>
      </p>
    </form>
  );
}
