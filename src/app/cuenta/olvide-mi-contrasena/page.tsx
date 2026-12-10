import type { Metadata } from "next";
import { FormularioRecuperacion } from "@/componentes/cuenta/FormularioRecuperacion";
import { MarcoCuenta } from "@/componentes/cuenta/MarcoCuenta";

export const metadata: Metadata = { title: "Recuperar contraseña" };

export default function PaginaRecuperacion() {
  return (
    <MarcoCuenta titulo="Recuperar contraseña">
      <p className="mb-5 text-base text-noche-4">
        Escribe tu correo y te enviaremos un enlace para elegir una contraseña nueva.
      </p>
      <FormularioRecuperacion />
    </MarcoCuenta>
  );
}
