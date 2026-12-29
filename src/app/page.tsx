import type { Metadata } from "next";
import { MarcoPagina } from "@/componentes/MarcoPagina";
import { BannerWhatsApp } from "@/componentes/portada/BannerWhatsApp";
import { CompraPorDeporte } from "@/componentes/portada/CompraPorDeporte";
import { Hero } from "@/componentes/portada/Hero";
import { LoMasBuscado } from "@/componentes/portada/LoMasBuscado";
import { catalogoActual } from "@/catalogo/actual";
import { aTarjeta } from "@/catalogo/tarjeta";
import { deportesDePortada } from "@/portada/menu";

// Portada: los deportes y los productos salen de la copia local del catálogo del ERP; el resto
// (banner, textos) es maqueta. «Lo más buscado» muestra por ahora los primeros del catálogo.
const PRODUCTOS_EN_PORTADA = 4;

// Cada página declara la suya: en el diseño general la heredarían las que no la tienen.
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Portada() {
  const catalogo = await catalogoActual();
  const deportes = deportesDePortada(catalogo);
  const destacados = catalogo.productos.slice(0, PRODUCTOS_EN_PORTADA).map(aTarjeta);
  return (
    <MarcoPagina aviso="Nueva temporada de running · Desafía los límites">
      <Hero />
      {deportes.length > 0 ? <CompraPorDeporte deportes={deportes} /> : null}
      {destacados.length > 0 ? <LoMasBuscado productos={destacados} /> : null}
      <BannerWhatsApp />
    </MarcoPagina>
  );
}
