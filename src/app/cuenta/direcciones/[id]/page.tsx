import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FormularioDireccion } from "@/componentes/cuenta/FormularioDireccion";
import { MarcoCuenta } from "@/componentes/cuenta/MarcoCuenta";
import { obtenerDireccion } from "@/cuentas/direcciones";
import { requerirSesion } from "@/cuentas/sesion";
import { esUuid } from "@/cuentas/solicitud";
import { baseDeDatos } from "@/db/servidor";

export const metadata: Metadata = { title: "Editar dirección" };

export default async function PaginaEditarDireccion({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const cliente = await requerirSesion();
  const { id } = await params;
  // Una dirección ajena o inexistente es igual de «no encontrada»: no se revela cuál es el caso.
  if (!esUuid(id)) notFound();
  const direccion = await obtenerDireccion(baseDeDatos(), cliente.id, id);
  if (!direccion) notFound();
  return (
    <MarcoCuenta titulo="Editar dirección">
      <FormularioDireccion direccion={direccion} />
    </MarcoCuenta>
  );
}
