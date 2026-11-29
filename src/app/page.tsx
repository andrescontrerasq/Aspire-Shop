import Link from "next/link";
import { Logo } from "@/componentes/Logo";

// Portada provisional del esqueleto: cabecera y hero con la marca. El catálogo llega en la W2.
export default function Portada() {
  return (
    <>
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-10 focus:rounded-full focus:bg-white focus:px-4 focus:py-2"
      >
        Ir al contenido
      </a>
      <header className="border-b border-border">
        <div className="mx-auto flex h-19 max-w-6xl items-center px-4 sm:px-14">
          <Link href="/" aria-label="Aspire, inicio">
            <Logo color="azul" ancho={150} />
          </Link>
        </div>
      </header>

      <main id="contenido">
        <section className="relative isolate overflow-hidden bg-aspire-azul">
          <div
            aria-hidden="true"
            className="trama-isotipo absolute inset-0 -z-10 bg-azul-2 opacity-35"
          />
          <div className="mx-auto flex min-h-[560px] max-w-6xl flex-col justify-center gap-6 px-4 py-24 sm:px-14">
            <span className="self-start rounded-full bg-aspire-verde px-3.5 py-1.5 text-sm font-bold text-aspire-noche">
              Muy pronto
            </span>
            <h1 className="font-display text-5xl font-bold italic leading-[0.95] text-white sm:text-7xl">
              Desafía
              <br />
              los límites
            </h1>
            <p className="max-w-md text-lg leading-relaxed text-aspire-lavanda">
              Estamos preparando la tienda en línea de Aspire. Cada movimiento tiene un propósito.
            </p>
          </div>
        </section>
      </main>
    </>
  );
}
