import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  FormularioContacto,
  FormularioDocumento,
  FormularioNombre,
} from "@/componentes/cuenta/FormulariosDeDatos";
import { MarcoCuenta } from "@/componentes/cuenta/MarcoCuenta";
import { VolverACuenta } from "@/componentes/cuenta/piezas";
import { baseDeDatos } from "@/db/servidor";
import { obtenerPerfil } from "@/cuentas/perfil";
import { requerirSesion } from "@/cuentas/sesion";

export const metadata: Metadata = { title: "Mis datos" };

export default async function PaginaDatos() {
  const cliente = await requerirSesion();
  const perfil = await obtenerPerfil(baseDeDatos(), cliente.id);
  if (!perfil) notFound();
  return (
    <MarcoCuenta titulo="Mis datos">
      <VolverACuenta />
      <div className="flex flex-col gap-10">
        <section aria-labelledby="titulo-nombre" className="flex flex-col gap-4">
          <h2 id="titulo-nombre" className="font-display text-xl font-bold text-aspire-azul">
            Nombre
          </h2>
          <p className="text-sm text-noche-4">Correo: {perfil.correo}</p>
          <FormularioNombre nombre={perfil.nombre} />
        </section>
        <section aria-labelledby="titulo-documento" className="flex flex-col gap-4">
          <h2 id="titulo-documento" className="font-display text-xl font-bold text-aspire-azul">
            Documento
          </h2>
          <FormularioDocumento documento={perfil.documento} />
        </section>
        <section aria-labelledby="titulo-contacto" className="flex flex-col gap-4">
          <h2 id="titulo-contacto" className="font-display text-xl font-bold text-aspire-azul">
            Ofertas y novedades
          </h2>
          <FormularioContacto aceptaContacto={perfil.aceptaContacto} />
        </section>
      </div>
    </MarcoCuenta>
  );
}
