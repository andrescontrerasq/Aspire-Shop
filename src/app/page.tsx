import { BannerWhatsApp } from "@/componentes/portada/BannerWhatsApp";
import { Cabecera } from "@/componentes/portada/Cabecera";
import { CompraPorDeporte } from "@/componentes/portada/CompraPorDeporte";
import { Hero } from "@/componentes/portada/Hero";
import { LoMasBuscado } from "@/componentes/portada/LoMasBuscado";
import { PiePagina } from "@/componentes/portada/PiePagina";
import { DEPORTES_EJEMPLO, PRODUCTOS_EJEMPLO } from "@/portada/ejemplo";

// Maqueta de la portada con datos de ejemplo (src/portada/ejemplo.ts). El catálogo real llega en la W2.
export default function Portada() {
  return (
    <>
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-30 focus:rounded-full focus:bg-white focus:px-4 focus:py-2"
      >
        Ir al contenido
      </a>
      <p className="bg-aspire-azul px-4 py-2.5 text-center text-[13px] font-medium text-white">
        Nueva temporada de running · Desafía los límites
      </p>
      <Cabecera />
      <main id="contenido">
        <Hero />
        <CompraPorDeporte deportes={DEPORTES_EJEMPLO} />
        <LoMasBuscado productos={PRODUCTOS_EJEMPLO} />
        <BannerWhatsApp />
      </main>
      <PiePagina />
    </>
  );
}
