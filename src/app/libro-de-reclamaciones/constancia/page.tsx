import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MarcoPagina } from "@/componentes/MarcoPagina";

// Constancia del reclamo. Solo muestra el número (sin datos personales) y nunca se indexa.

export const metadata: Metadata = {
  title: "Reclamo recibido",
  robots: { index: false, follow: false },
};

const FORMATO_NUMERO = /^R-\d{4}-\d{6,}$/;

export default async function PaginaConstancia({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { numero } = await searchParams;
  if (typeof numero !== "string" || !FORMATO_NUMERO.test(numero)) {
    redirect("/libro-de-reclamaciones");
  }
  return (
    <MarcoPagina>
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8 lg:py-12">
        <h1 className="mb-4 font-display text-3xl font-bold text-aspire-azul sm:text-4xl">
          Recibimos tu reclamo
        </h1>
        <p className="mb-2 text-base text-aspire-noche">Tu número de reclamo es:</p>
        <p className="mb-6 font-display text-2xl font-bold text-aspire-indigo">{numero}</p>
        <p className="mb-4 text-base text-noche-4">
          Guarda este número para hacerle seguimiento. Responderemos dentro del plazo que establece
          la ley.
        </p>
        <Link
          href="/"
          className="inline-flex h-12 items-center rounded-full bg-aspire-azul px-8 font-bold text-white hover:bg-aspire-indigo"
        >
          Volver al inicio
        </Link>
      </div>
    </MarcoPagina>
  );
}
