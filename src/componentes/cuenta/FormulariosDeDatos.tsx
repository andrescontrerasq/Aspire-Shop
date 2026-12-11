"use client";

import { useActionState } from "react";
import {
  guardarContacto,
  guardarDocumentoDeCuenta,
  guardarNombre,
} from "@/cuentas/acciones-cuenta";
import { ESTADO_CUENTA_INICIAL } from "@/cuentas/estado";
import { Avisos, BOTON, CAMPO, Campo, propsDeCampo } from "./piezas";

export function FormularioNombre({ nombre }: { nombre: string }) {
  const [estado, accion, enviando] = useActionState(guardarNombre, ESTADO_CUENTA_INICIAL);
  return (
    <form action={accion} className="flex flex-col gap-4" noValidate>
      <Avisos estado={estado} />
      <Campo id="nombre" etiqueta="Nombre" error={estado.errores.nombre}>
        <input
          {...propsDeCampo(estado, "nombre")}
          defaultValue={estado.valores.nombre ?? nombre}
          autoComplete="name"
          required
          maxLength={120}
          className={CAMPO}
        />
      </Campo>
      <button type="submit" disabled={enviando} className={BOTON}>
        {enviando ? "Guardando…" : "Guardar nombre"}
      </button>
    </form>
  );
}

export function FormularioDocumento({
  documento,
}: {
  documento: { tipo: "dni" | "ruc"; numero: string } | null;
}) {
  const [estado, accion, enviando] = useActionState(
    guardarDocumentoDeCuenta,
    ESTADO_CUENTA_INICIAL,
  );
  return (
    <form action={accion} className="flex flex-col gap-4" noValidate>
      <Avisos estado={estado} />
      <Campo id="tipoDocumento" etiqueta="Tipo de documento" error={estado.errores.tipoDocumento}>
        <select
          {...propsDeCampo(estado, "tipoDocumento")}
          defaultValue={estado.valores.tipoDocumento ?? documento?.tipo ?? "dni"}
          className={CAMPO}
        >
          <option value="dni">DNI</option>
          <option value="ruc">RUC</option>
        </select>
      </Campo>
      <Campo
        id="numeroDocumento"
        etiqueta="Número de documento"
        error={estado.errores.numeroDocumento}
        ayuda="Lo usamos para tus comprobantes de pago. No lo compartimos."
      >
        <input
          {...propsDeCampo(estado, "numeroDocumento", true)}
          defaultValue={estado.valores.numeroDocumento ?? documento?.numero ?? ""}
          inputMode="numeric"
          autoComplete="off"
          required
          maxLength={20}
          className={CAMPO}
        />
      </Campo>
      <button type="submit" disabled={enviando} className={BOTON}>
        {enviando ? "Guardando…" : "Guardar documento"}
      </button>
    </form>
  );
}

export function FormularioContacto({ aceptaContacto }: { aceptaContacto: boolean }) {
  const [estado, accion, enviando] = useActionState(guardarContacto, ESTADO_CUENTA_INICIAL);
  return (
    <form action={accion} className="flex flex-col gap-4" noValidate>
      <Avisos estado={estado} />
      <label className="flex items-start gap-3 text-sm text-aspire-noche">
        <input
          type="checkbox"
          name="aceptaContacto"
          defaultChecked={aceptaContacto}
          className="mt-1 size-5"
        />
        <span>Quiero recibir ofertas y novedades por correo.</span>
      </label>
      <button type="submit" disabled={enviando} className={BOTON}>
        {enviando ? "Guardando…" : "Guardar preferencia"}
      </button>
    </form>
  );
}
