import type { Metadata } from "next";
import Link from "next/link";
import { MarcoCuenta } from "@/componentes/cuenta/MarcoCuenta";

export const metadata: Metadata = { title: "Cuenta eliminada" };

export default function PaginaCuentaEliminada() {
  return (
    <MarcoCuenta titulo="Eliminamos tu cuenta">
      <div className="flex flex-col gap-4 text-base text-aspire-noche">
        <p>Tus datos se borraron. Gracias por haber comprado con nosotros.</p>
        <Link href="/" className="font-bold text-aspire-azul underline">
          Volver al inicio
        </Link>
      </div>
    </MarcoCuenta>
  );
}
