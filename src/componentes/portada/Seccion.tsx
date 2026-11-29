import Link from "next/link";
import type { ReactNode } from "react";

// Sección con título h2 y enlace «ver todo». La región toma su nombre del título.
export function Seccion({
  id,
  titulo,
  enlace,
  children,
}: {
  id: string;
  titulo: string;
  enlace: { texto: string; ruta: string };
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="mx-auto max-w-7xl px-4 py-12 sm:px-8 lg:px-14 lg:py-16"
    >
      <div className="mb-6 flex flex-wrap items-baseline gap-4">
        <h2 id={id} className="font-display text-3xl font-bold text-aspire-azul sm:text-4xl">
          {titulo}
        </h2>
        <span className="flex-1" />
        <Link
          prefetch={false}
          href={enlace.ruta}
          className="text-[15px] font-bold text-aspire-indigo underline-offset-4 hover:text-aspire-azul hover:underline"
        >
          {enlace.texto}
        </Link>
      </div>
      {children}
    </section>
  );
}
