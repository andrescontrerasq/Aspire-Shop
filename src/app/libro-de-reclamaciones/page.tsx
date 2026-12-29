import type { Metadata } from "next";
import { AvisoEmpresa } from "@/componentes/legal/AvisoEmpresa";
import { FormularioReclamo } from "@/componentes/legal/FormularioReclamo";
import { MarcoPagina } from "@/componentes/MarcoPagina";
import { entorno } from "@/config/servidor";
import { datosDeLaEmpresa } from "@/legal/empresa";

// Libro de Reclamaciones virtual, obligatorio en Perú (Código de Protección y Defensa del
// Consumidor). El envío lo atiende la acción de src/reclamos/accion.ts.

export const metadata: Metadata = {
  title: "Libro de Reclamaciones",
  description: "Registra un reclamo o una queja sobre un producto o servicio de Aspire.",
  alternates: { canonical: "/libro-de-reclamaciones" },
};

export default function PaginaLibroDeReclamaciones() {
  const empresa = datosDeLaEmpresa(entorno);
  return (
    <MarcoPagina>
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8 lg:py-12">
        <h1 className="mb-3 font-display text-3xl font-bold text-aspire-azul sm:text-4xl">
          Libro de Reclamaciones
        </h1>
        <AvisoEmpresa empresa={empresa} />
        {empresa.completos ? (
          <p className="mb-2 text-sm text-noche-4">
            {empresa.razonSocial} · RUC {empresa.ruc} · {empresa.domicilio}
          </p>
        ) : null}
        <p className="mb-8 text-base text-noche-4">
          Completa este formulario para registrar un reclamo o una queja. Te daremos un número para
          que le hagas seguimiento.
        </p>
        <FormularioReclamo />
      </div>
    </MarcoPagina>
  );
}
