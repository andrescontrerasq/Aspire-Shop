import { MarcoPagina } from "@/componentes/MarcoPagina";
import { BannerWhatsApp } from "@/componentes/portada/BannerWhatsApp";
import { CompraPorDeporte } from "@/componentes/portada/CompraPorDeporte";
import { Hero } from "@/componentes/portada/Hero";
import { LoMasBuscado } from "@/componentes/portada/LoMasBuscado";
import { DEPORTES_EJEMPLO, PRODUCTOS_EJEMPLO } from "@/portada/ejemplo";

// Maqueta de la portada con datos de ejemplo (src/portada/ejemplo.ts). El catálogo real llega en la W2.
export default function Portada() {
  return (
    <MarcoPagina aviso="Nueva temporada de running · Desafía los límites">
      <Hero />
      <CompraPorDeporte deportes={DEPORTES_EJEMPLO} />
      <LoMasBuscado productos={PRODUCTOS_EJEMPLO} />
      <BannerWhatsApp />
    </MarcoPagina>
  );
}
