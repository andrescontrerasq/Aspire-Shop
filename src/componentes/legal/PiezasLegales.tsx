import type { ReactNode } from "react";

export function SeccionLegal({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 font-display text-xl font-bold text-aspire-azul">{titulo}</h2>
      <div className="flex flex-col gap-3 text-base leading-relaxed text-aspire-noche">
        {children}
      </div>
    </section>
  );
}

// Marcador visible de un dato de negocio que aún no está confirmado: nada se inventa.
export function PorConfirmar({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-md bg-aspire-lavanda px-2 py-0.5 text-sm font-semibold text-aspire-noche">
      Por confirmar: {children}
    </span>
  );
}

export function EncabezadoLegal({
  titulo,
  actualizado,
  borrador = true,
}: {
  titulo: string;
  actualizado: string;
  borrador?: boolean;
}) {
  return (
    <>
      <h1 className="mb-2 font-display text-3xl font-bold text-aspire-azul sm:text-4xl">
        {titulo}
      </h1>
      <p className="mb-6 text-sm text-noche-4">
        Última actualización: {actualizado}
        {borrador ? " · Borrador pendiente de revisión" : ""}
      </p>
    </>
  );
}
