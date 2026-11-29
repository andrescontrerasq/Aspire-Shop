import type { Metadata } from "next";
import { PaginaPublico } from "@/componentes/catalogo/PaginaPublico";

export const metadata: Metadata = {
  title: "Hombre",
  description: "Zapatillas, ropa y equipos deportivos para hombre.",
  // Los filtros no crean páginas distintas para buscadores.
  alternates: { canonical: "/hombre" },
};

export default function PaginaHombre({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <PaginaPublico publico="hombre" ruta="/hombre" searchParams={searchParams} />;
}
