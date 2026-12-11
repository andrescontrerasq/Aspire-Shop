import type { ReactNode } from "react";
import { MarcoPagina } from "@/componentes/MarcoPagina";
import { cuentasDisponibles } from "@/cuentas/servidor";
import { MENSAJE_NO_DISPONIBLE } from "@/cuentas/mensajes";

// Estructura común de las pantallas de cuenta: título, aviso opcional y contenido. Si las cuentas no
// están habilitadas (falta configuración) se avisa en vez de mostrar formularios que no funcionan.
export function MarcoCuenta({
  titulo,
  aviso,
  ancho = "angosto",
  children,
}: {
  titulo: string;
  aviso?: string | null;
  ancho?: "angosto" | "medio";
  children: ReactNode;
}) {
  const disponible = cuentasDisponibles();
  return (
    <MarcoPagina>
      <div
        className={`mx-auto px-4 py-8 sm:px-8 lg:py-12 ${ancho === "medio" ? "max-w-2xl" : "max-w-md"}`}
      >
        <h1 className="mb-5 font-display text-3xl font-bold text-aspire-azul">{titulo}</h1>
        {aviso ? (
          <p
            role="status"
            className="mb-5 rounded-xl border-2 border-aspire-azul bg-white p-4 text-sm text-aspire-noche"
          >
            {aviso}
          </p>
        ) : null}
        {disponible ? (
          children
        ) : (
          <p role="alert" className="text-base text-noche-4">
            {MENSAJE_NO_DISPONIBLE}
          </p>
        )}
      </div>
    </MarcoPagina>
  );
}
