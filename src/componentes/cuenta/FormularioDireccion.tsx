"use client";

import Link from "next/link";
import { useActionState } from "react";
import { guardarDireccion } from "@/cuentas/acciones-cuenta";
import type { Direccion } from "@/cuentas/direcciones";
import { ESTADO_CUENTA_INICIAL } from "@/cuentas/estado";
import { Avisos, BOTON, CAMPO, Campo, ENLACE, propsDeCampo } from "./piezas";

type Campos =
  "destinatario" | "linea" | "referencia" | "distrito" | "provincia" | "departamento" | "telefono";

export function FormularioDireccion({ direccion }: { direccion?: Direccion }) {
  const [estado, accion, enviando] = useActionState(guardarDireccion, ESTADO_CUENTA_INICIAL);
  const valor = (campo: Campos) => estado.valores[campo] ?? direccion?.[campo] ?? "";
  const texto = (
    campo: Campos,
    etiqueta: string,
    opciones: { autoComplete?: string; requerido?: boolean; max: number; tipo?: string },
  ) => (
    <Campo id={campo} etiqueta={etiqueta} error={estado.errores[campo]}>
      <input
        {...propsDeCampo(estado, campo)}
        type={opciones.tipo ?? "text"}
        defaultValue={valor(campo)}
        autoComplete={opciones.autoComplete}
        required={opciones.requerido ?? true}
        maxLength={opciones.max}
        className={CAMPO}
      />
    </Campo>
  );

  return (
    <form action={accion} className="flex flex-col gap-4" noValidate>
      <Avisos estado={estado} />
      <input type="hidden" name="id" value={direccion?.id ?? estado.valores.id ?? ""} />
      {texto("destinatario", "Quién recibe", { autoComplete: "name", max: 120 })}
      {texto("linea", "Dirección", { autoComplete: "street-address", max: 200 })}
      {texto("referencia", "Referencia (opcional)", { requerido: false, max: 200 })}
      {texto("distrito", "Distrito", { autoComplete: "address-level3", max: 60 })}
      {texto("provincia", "Provincia", { autoComplete: "address-level2", max: 60 })}
      {texto("departamento", "Departamento", { autoComplete: "address-level1", max: 60 })}
      {texto("telefono", "Celular de contacto", { autoComplete: "tel", max: 20, tipo: "tel" })}
      <label className="flex items-start gap-3 text-sm text-aspire-noche">
        <input
          type="checkbox"
          name="predeterminada"
          defaultChecked={direccion?.predeterminada ?? false}
          className="mt-1 size-5"
        />
        <span>Usar como mi dirección predeterminada.</span>
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={enviando} className={BOTON}>
          {enviando ? "Guardando…" : "Guardar dirección"}
        </button>
        <Link href="/cuenta/direcciones" prefetch={false} className={ENLACE}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
