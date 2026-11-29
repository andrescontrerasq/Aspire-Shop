import type { Metadata } from "next";
import { PaginaPublico } from "@/componentes/catalogo/PaginaPublico";

export const metadata: Metadata = {
  title: "Mujer",
  description: "Zapatillas, ropa y equipos deportivos para mujer.",
  // Los filtros no crean páginas distintas para buscadores.
  alternates: { canonical: "/mujer" },
};

export default function PaginaMujer({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <PaginaPublico publico="mujer" ruta="/mujer" searchParams={searchParams} />;
}
