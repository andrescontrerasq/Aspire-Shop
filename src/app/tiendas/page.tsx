import type { Metadata } from "next";
import {
  EncabezadoLegal,
  PorConfirmar,
  SeccionLegal as Seccion,
} from "@/componentes/legal/PiezasLegales";
import { MarcoPagina } from "@/componentes/MarcoPagina";

export const metadata: Metadata = {
  title: "Nuestras tiendas",
  description: "Dónde encontrar las tiendas de Aspire en Lima.",
};

export default function PaginaTiendas() {
  return (
    <MarcoPagina>
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8 lg:py-12">
        <EncabezadoLegal
          titulo="Nuestras tiendas"
          actualizado="12 de diciembre de 2026"
          borrador={false}
        />

        <Seccion titulo="Tienda 1">
          <p>
            <PorConfirmar>dirección y horario</PorConfirmar>
          </p>
        </Seccion>
        <Seccion titulo="Tienda 2">
          <p>
            <PorConfirmar>dirección y horario</PorConfirmar>
          </p>
        </Seccion>
      </div>
    </MarcoPagina>
  );
}
