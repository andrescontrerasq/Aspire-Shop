import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FormularioRegistro } from "@/componentes/cuenta/FormularioRegistro";
import { MarcoCuenta } from "@/componentes/cuenta/MarcoCuenta";
import { obtenerSesion } from "@/cuentas/sesion";

export const metadata: Metadata = { title: "Crear cuenta" };

export default async function PaginaRegistro() {
  if (await obtenerSesion()) redirect("/cuenta");
  return (
    <MarcoCuenta titulo="Crear cuenta">
      <FormularioRegistro />
    </MarcoCuenta>
  );
}
