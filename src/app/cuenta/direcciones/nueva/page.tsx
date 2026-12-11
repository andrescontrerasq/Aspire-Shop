import type { Metadata } from "next";
import { FormularioDireccion } from "@/componentes/cuenta/FormularioDireccion";
import { MarcoCuenta } from "@/componentes/cuenta/MarcoCuenta";
import { requerirSesion } from "@/cuentas/sesion";

export const metadata: Metadata = { title: "Agregar dirección" };

export default async function PaginaNuevaDireccion() {
  await requerirSesion();
  return (
    <MarcoCuenta titulo="Agregar dirección">
      <FormularioDireccion />
    </MarcoCuenta>
  );
}
