import type { ReactNode } from "react";
import { Cabecera } from "@/componentes/portada/Cabecera";
import { PiePagina } from "@/componentes/portada/PiePagina";

// Estructura común de las páginas de la tienda: salto al contenido, cabecera, contenido y pie.
export function MarcoPagina({ children, aviso }: { children: ReactNode; aviso?: string }) {
  return (
    <>
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-30 focus:rounded-full focus:bg-white focus:px-4 focus:py-2"
      >
        Ir al contenido
      </a>
      {aviso ? (
        <p className="bg-aspire-azul px-4 py-2.5 text-center text-[13px] font-medium text-white">
          {aviso}
        </p>
      ) : null}
      <Cabecera />
      <main id="contenido">{children}</main>
      <PiePagina />
    </>
  );
}
