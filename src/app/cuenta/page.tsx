import type { Metadata } from "next";
import { MarcoCuenta } from "@/componentes/cuenta/MarcoCuenta";
import { salir } from "@/cuentas/acciones";
import { requerirSesion } from "@/cuentas/sesion";

export const metadata: Metadata = { title: "Mi cuenta" };

export default async function PaginaCuenta() {
  const cliente = await requerirSesion();
  return (
    <MarcoCuenta titulo="Mi cuenta">
      <div className="flex flex-col gap-5">
        <p className="text-base text-aspire-noche">
          Hola, <strong>{cliente.nombre}</strong>.
        </p>
        <p className="text-sm text-noche-4">{cliente.correo}</p>
        <form action={salir}>
          <button
            type="submit"
            className="inline-flex h-12 items-center justify-center rounded-full border-2 border-aspire-azul px-8 text-base font-bold text-aspire-azul hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Cerrar sesión
          </button>
        </form>
      </div>
    </MarcoCuenta>
  );
}
