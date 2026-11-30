"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Logo } from "@/componentes/Logo";

// Error inesperado en una página. No muestra el mensaje técnico (puede revelar detalles
// internos): solo el código de referencia que Next calcula, para que soporte lo busque en los
// registros. Nada de datos personales en consola.

const BOTON =
  "inline-flex h-13 items-center rounded-full px-7 font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export default function ErrorDePagina({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Error de página", error.digest ?? "sin referencia");
  }, [error.digest]);

  return (
    <main
      id="contenido"
      className="mx-auto flex max-w-3xl flex-col items-start gap-5 px-4 py-16 sm:px-8 lg:py-24"
    >
      <Link href="/" aria-label="Aspire, ir a la portada">
        <Logo ancho={140} />
      </Link>
      <p className="mt-6 text-sm font-bold text-aspire-indigo">Algo salió mal</p>
      <h1 className="font-display text-4xl font-bold text-aspire-azul sm:text-5xl">
        No pudimos mostrar esta página
      </h1>
      <p className="max-w-xl text-lg text-noche-4">
        Fue un problema nuestro, no tuyo. Inténtalo de nuevo o vuelve a la portada.
      </p>
      {error.digest ? (
        <p className="text-sm text-noche-4">Código de referencia: {error.digest}</p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={reset}
          className={`${BOTON} bg-aspire-azul text-white hover:bg-azul-2`}
        >
          Intentar de nuevo
        </button>
        <Link
          href="/"
          className={`${BOTON} border-2 border-aspire-azul text-aspire-azul hover:bg-aspire-lavanda`}
        >
          Ir a la portada
        </Link>
      </div>
    </main>
  );
}
