import type { Metadata } from "next";
import { FormularioEliminarCuenta } from "@/componentes/cuenta/FormularioEliminarCuenta";
import { MarcoCuenta } from "@/componentes/cuenta/MarcoCuenta";
import { VolverACuenta } from "@/componentes/cuenta/piezas";
import { requerirSesion } from "@/cuentas/sesion";

export const metadata: Metadata = { title: "Eliminar mi cuenta" };

export default async function PaginaEliminarCuenta() {
  await requerirSesion();
  return (
    <MarcoCuenta titulo="Eliminar mi cuenta">
      <VolverACuenta />
      <div className="mb-6 flex flex-col gap-3 text-base text-aspire-noche">
        <p>
          Se borrarán tu cuenta, tus direcciones, tu documento y tus preferencias. No se puede
          deshacer.
        </p>
        <p className="text-noche-4">
          Los comprobantes y pedidos ya emitidos los conservamos el tiempo que exige la ley.
        </p>
      </div>
      <FormularioEliminarCuenta />
    </MarcoCuenta>
  );
}
