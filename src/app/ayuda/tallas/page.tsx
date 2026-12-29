import type { Metadata } from "next";
import {
  EncabezadoLegal,
  PorConfirmar,
  SeccionLegal as Seccion,
} from "@/componentes/legal/PiezasLegales";
import { MarcoPagina } from "@/componentes/MarcoPagina";

export const metadata: Metadata = {
  title: "Guía de tallas",
  description: "Cómo elegir tu talla en Aspire.",
  alternates: { canonical: "/ayuda/tallas" },
};

export default function PaginaTallas() {
  return (
    <MarcoPagina>
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8 lg:py-12">
        <EncabezadoLegal
          titulo="Guía de tallas"
          actualizado="12 de diciembre de 2026"
          borrador={false}
        />

        <Seccion titulo="Calzado y ropa">
          <p>
            <PorConfirmar>tablas de tallas de calzado y de ropa</PorConfirmar>
          </p>
          <p>Mientras tanto, escríbenos por WhatsApp y te ayudamos a elegir.</p>
        </Seccion>
      </div>
    </MarcoPagina>
  );
}
