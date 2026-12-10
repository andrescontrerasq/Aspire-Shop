import type { Metadata } from "next";
import Link from "next/link";
import { MarcoCuenta } from "@/componentes/cuenta/MarcoCuenta";

export const metadata: Metadata = { title: "Revisa tu correo" };

// La misma pantalla para un correo nuevo y para uno que ya tenía cuenta: no revela cuál es el caso.
export default function PaginaRevisaTuCorreo() {
  return (
    <MarcoCuenta titulo="Revisa tu correo">
      <div className="flex flex-col gap-4 text-base text-aspire-noche">
        <p>
          Te enviamos un mensaje para continuar. Si no lo ves en unos minutos, revisa la carpeta de
          correo no deseado.
        </p>
        <p className="text-noche-4">El enlace vence en 1 hora.</p>
        <Link
          href="/cuenta/ingresar"
          prefetch={false}
          className="font-bold text-aspire-azul underline"
        >
          Ir a ingresar
        </Link>
      </div>
    </MarcoCuenta>
  );
}
