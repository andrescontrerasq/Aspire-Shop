import Link from "next/link";
import { MarcadorFoto } from "./MarcadorFoto";

export function Hero() {
  return (
    <section
      aria-labelledby="hero-titulo"
      className="relative isolate flex min-h-[560px] flex-wrap overflow-hidden bg-aspire-azul"
    >
      <div
        aria-hidden="true"
        className="trama-isotipo absolute inset-0 -z-10 bg-azul-2 opacity-35"
      />
      <div className="flex flex-[1_1_520px] flex-col justify-center gap-6 px-4 py-14 sm:px-8 lg:px-14 lg:py-24">
        <span className="self-start rounded-full bg-aspire-verde px-3.5 py-1.5 text-sm font-bold text-aspire-noche">
          Nueva colección
        </span>
        <h1
          id="hero-titulo"
          className="font-display text-5xl leading-[0.95] font-bold tracking-tight text-white italic sm:text-7xl lg:text-8xl"
        >
          Desafía
          <br />
          los límites
        </h1>
        <p className="max-w-md text-lg leading-relaxed text-aspire-lavanda">
          Cada movimiento tiene un propósito. Equípate para tu próximo nivel, en la pista o en la
          cancha.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            prefetch={false}
            href="/productos"
            className="inline-flex h-13 items-center rounded-full bg-aspire-verde px-7 font-bold text-aspire-noche hover:bg-verde-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Comprar ahora
          </Link>
          <Link
            prefetch={false}
            href="/novedades"
            className="inline-flex h-13 items-center rounded-full border-2 border-white px-7 font-bold text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Ver novedades
          </Link>
        </div>
      </div>
      <MarcadorFoto
        className="min-h-[320px] flex-[1_1_480px] border-t border-azul-3 bg-azul-2 text-indigo-4 lg:min-h-[420px] lg:border-t-0 lg:border-l"
        texto="Foto de campaña"
        detalle="Persona en movimiento, tonos azulados, fondo plano o textura deportiva"
      />
    </section>
  );
}
