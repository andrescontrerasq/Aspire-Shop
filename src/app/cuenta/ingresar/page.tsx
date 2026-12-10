import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FormularioIngreso } from "@/componentes/cuenta/FormularioIngreso";
import { MarcoCuenta } from "@/componentes/cuenta/MarcoCuenta";
import { obtenerSesion } from "@/cuentas/sesion";

export const metadata: Metadata = { title: "Ingresar" };

type Parametros = Promise<Record<string, string | string[] | undefined>>;

// Avisos que llegan por la URL tras un enlace del correo. Solo se leen banderas conocidas.
function avisoDe(parametros: Record<string, string | string[] | undefined>): string | null {
  if (parametros.verificado === "1") return "Tu correo quedó confirmado. Ya puedes ingresar.";
  if (parametros.restablecida === "1") return "Tu contraseña cambió. Ingresa con la nueva.";
  if (typeof parametros.error === "string") {
    return "El enlace venció o no es válido. Ingresa y, si falta confirmar tu correo, te enviamos uno nuevo.";
  }
  return null;
}

export default async function PaginaIngreso({ searchParams }: { searchParams: Parametros }) {
  if (await obtenerSesion()) redirect("/cuenta");
  return (
    <MarcoCuenta titulo="Ingresar" aviso={avisoDe(await searchParams)}>
      <FormularioIngreso />
    </MarcoCuenta>
  );
}
