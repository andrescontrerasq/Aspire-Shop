import Link from "next/link";
import type { DeportePortada } from "@/portada/menu";
import { Seccion } from "./Seccion";

export function TarjetaDeporte({ deporte }: { deporte: DeportePortada }) {
  return (
    <Link
      prefetch={false}
      href={deporte.ruta}
      className={`relative flex h-44 items-end overflow-hidden rounded-xl p-5 sm:h-72 sm:p-6 ${deporte.fondo} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`}
    >
      <span aria-hidden="true" className="absolute top-4 left-5 text-xs text-indigo-4 sm:left-6">
        [Foto {deporte.nombre.toLowerCase()}]
      </span>
      <span className="font-display text-2xl font-bold text-white italic sm:text-3xl">
        {deporte.nombre}
      </span>
    </Link>
  );
}

export function CompraPorDeporte({ deportes }: { deportes: readonly DeportePortada[] }) {
  return (
    <Seccion
      id="compra-por-deporte"
      titulo="Compra por deporte"
      enlace={{ texto: "Ver todos los deportes", ruta: "/deportes" }}
    >
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {deportes.map((deporte) => (
          <li key={deporte.ruta}>
            <TarjetaDeporte deporte={deporte} />
          </li>
        ))}
      </ul>
    </Seccion>
  );
}
