import type { Metadata } from "next";
import Link from "next/link";
import { MarcoCuenta } from "@/componentes/cuenta/MarcoCuenta";
import { ENLACE } from "@/componentes/cuenta/piezas";
import { salir } from "@/cuentas/acciones";
import { requerirSesion } from "@/cuentas/sesion";

export const metadata: Metadata = { title: "Mi cuenta" };

const OPCIONES = [
  {
    href: "/cuenta/compras",
    titulo: "Mis compras",
    detalle: "Lo que compraste en tienda, por mensaje y en la web",
  },
  {
    href: "/cuenta/puntos",
    titulo: "Mis puntos",
    detalle: "Tu saldo y cómo usarlo como descuento",
  },
  {
    href: "/cuenta/datos",
    titulo: "Mis datos",
    detalle: "Nombre, documento y preferencias de contacto",
  },
  { href: "/favoritos", titulo: "Favoritos", detalle: "Los productos que guardaste" },
  { href: "/cuenta/direcciones", titulo: "Mis direcciones", detalle: "Dónde recibes tus pedidos" },
] as const;

export default async function PaginaCuenta() {
  const cliente = await requerirSesion();
  return (
    <MarcoCuenta titulo="Mi cuenta">
      <div className="flex flex-col gap-6">
        <div>
          <p className="text-base text-aspire-noche">
            Hola, <strong>{cliente.nombre}</strong>.
          </p>
          <p className="text-sm text-noche-4">{cliente.correo}</p>
        </div>
        <ul className="flex flex-col gap-3">
          {OPCIONES.map((opcion) => (
            <li key={opcion.href}>
              <Link
                href={opcion.href}
                prefetch={false}
                className="block rounded-xl border border-noche-4 bg-white p-4 hover:border-aspire-azul focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span className="block font-bold text-aspire-azul">{opcion.titulo}</span>
                <span className="block text-sm text-noche-4">{opcion.detalle}</span>
              </Link>
            </li>
          ))}
        </ul>
        <form action={salir}>
          <button
            type="submit"
            className="inline-flex h-12 items-center justify-center rounded-full border-2 border-aspire-azul px-8 text-base font-bold text-aspire-azul hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Cerrar sesión
          </button>
        </form>
        <p className="text-sm text-noche-4">
          <Link href="/cuenta/eliminar" prefetch={false} className={ENLACE}>
            Eliminar mi cuenta
          </Link>
        </p>
      </div>
    </MarcoCuenta>
  );
}
