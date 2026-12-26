import Link from "next/link";
import type { ReactNode } from "react";
import type { EstadoCuenta } from "@/cuentas/estado";

// Piezas comunes de los formularios de cuenta. Mismo aspecto que el Libro de Reclamaciones.

export const ANILLO =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
export const CAMPO = `block w-full rounded-lg border border-noche-4 bg-white px-3 py-2.5 text-base text-aspire-noche ${ANILLO}`;
export const BOTON = `inline-flex h-12 items-center justify-center self-start rounded-full bg-aspire-azul px-8 text-base font-bold text-white hover:bg-aspire-indigo disabled:opacity-60 ${ANILLO}`;
export const ENLACE = `font-bold text-aspire-azul underline ${ANILLO}`;

export function Campo({
  id,
  etiqueta,
  error,
  ayuda,
  children,
}: {
  id: string;
  etiqueta: string;
  error?: string;
  ayuda?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-bold text-aspire-noche">
        {etiqueta}
      </label>
      {children}
      {ayuda ? (
        <p id={`${id}-ayuda`} className="text-[13px] text-noche-4">
          {ayuda}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-[13px] font-bold text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Atributos de accesibilidad de un campo según su error y su ayuda. */
export function propsDeCampo(estado: Pick<EstadoCuenta, "errores">, id: string, conAyuda = false) {
  const error = estado.errores[id];
  return {
    id,
    name: id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby":
      [error ? `${id}-error` : null, conAyuda ? `${id}-ayuda` : null].filter(Boolean).join(" ") ||
      undefined,
  };
}

/** Errores generales y aviso de éxito del formulario. */
export function Avisos({ estado }: { estado: EstadoCuenta }) {
  const mensajes = [...(estado.general ? [estado.general] : []), ...Object.values(estado.errores)];
  return (
    <>
      {mensajes.length > 0 ? (
        <div role="alert" className="rounded-xl border-2 border-red-700 bg-white p-4 text-sm">
          <p className="font-bold text-red-700">Revisa lo siguiente:</p>
          <ul className="mt-2 list-disc pl-5 text-aspire-noche">
            {mensajes.map((mensaje) => (
              <li key={mensaje}>{mensaje}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {estado.exito ? (
        <div
          role="status"
          className="rounded-xl border-2 border-aspire-azul bg-white p-4 text-sm text-aspire-noche"
        >
          {estado.exito}
        </div>
      ) : null}
    </>
  );
}

/** Enlace de regreso al resumen de la cuenta. */
export function VolverACuenta() {
  return (
    <Link href="/cuenta" prefetch={false} className={`${ENLACE} mb-5 inline-block text-sm`}>
      ← Mi cuenta
    </Link>
  );
}
