"use client";

import { useActionState } from "react";
import { Avisos, BOTON, propsDeCampo } from "@/componentes/cuenta/piezas";
import { ESTADO_CUENTA_INICIAL } from "@/cuentas/estado";
import { inscribirseEnPuntos } from "@/puntos/acciones";

export function FormularioInscripcion({ version }: { version: string }) {
  const [estado, accion, enviando] = useActionState(inscribirseEnPuntos, ESTADO_CUENTA_INICIAL);
  return (
    <form action={accion} className="flex flex-col gap-4" noValidate>
      <Avisos estado={estado} />
      <input type="hidden" name="version" value={version} />
      <div className="flex flex-col gap-1.5">
        <label className="flex items-start gap-3 text-sm text-aspire-noche">
          <input
            {...propsDeCampo(estado, "acepta")}
            type="checkbox"
            required
            className="mt-0.5 size-5 shrink-0"
          />
          <span>Leí y acepto los términos del programa de puntos.</span>
        </label>
        {estado.errores.acepta ? (
          <p id="acepta-error" className="text-[13px] font-bold text-red-700">
            {estado.errores.acepta}
          </p>
        ) : null}
      </div>
      <button type="submit" disabled={enviando} className={BOTON}>
        {enviando ? "Inscribiendo…" : "Inscribirme"}
      </button>
    </form>
  );
}
