import type { Metadata } from "next";
import {
  EncabezadoLegal,
  PorConfirmar,
  SeccionLegal as Seccion,
} from "@/componentes/legal/PiezasLegales";
import { MarcoPagina } from "@/componentes/MarcoPagina";

export const metadata: Metadata = {
  title: "Cambios y devoluciones",
  description: "Cómo cambiar o devolver un producto de Aspire.",
  alternates: { canonical: "/ayuda/cambios" },
};

export default function PaginaCambios() {
  return (
    <MarcoPagina>
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8 lg:py-12">
        <EncabezadoLegal titulo="Cambios y devoluciones" actualizado="12 de diciembre de 2026" />

        <Seccion titulo="Cómo funciona">
          <p>
            <PorConfirmar>
              plazo, estado del producto y pasos para cambios y devoluciones
            </PorConfirmar>
          </p>
          <p>
            Si compraste un producto y no estás conforme, puedes registrar un reclamo en el{" "}
            <a href="/libro-de-reclamaciones" className="underline">
              Libro de Reclamaciones
            </a>
            .
          </p>
        </Seccion>
      </div>
    </MarcoPagina>
  );
}
