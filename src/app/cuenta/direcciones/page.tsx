import type { Metadata } from "next";
import Link from "next/link";
import { MarcoCuenta } from "@/componentes/cuenta/MarcoCuenta";
import { ENLACE, VolverACuenta } from "@/componentes/cuenta/piezas";
import { eliminarDireccionDeCuenta, predeterminarDireccion } from "@/cuentas/acciones-cuenta";
import { listarDirecciones, MAX_DIRECCIONES } from "@/cuentas/direcciones";
import { requerirSesion } from "@/cuentas/sesion";
import { baseDeDatos } from "@/db/servidor";

export const metadata: Metadata = { title: "Mis direcciones" };

const BOTON_CHICO =
  "inline-flex h-10 items-center rounded-full border-2 border-aspire-azul px-4 text-sm font-bold text-aspire-azul hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export default async function PaginaDirecciones() {
  const cliente = await requerirSesion();
  const lista = await listarDirecciones(baseDeDatos(), cliente.id);
  return (
    <MarcoCuenta titulo="Mis direcciones" ancho="medio">
      <VolverACuenta />
      {lista.length === 0 ? (
        <p className="mb-6 text-base text-noche-4">Aún no guardaste ninguna dirección.</p>
      ) : (
        <ul className="mb-6 flex flex-col gap-4">
          {lista.map((d) => (
            <li key={d.id} className="rounded-xl border border-noche-4 bg-white p-4">
              <p className="flex flex-wrap items-center gap-2 font-bold text-aspire-noche">
                {d.destinatario}
                {d.predeterminada ? (
                  <span className="rounded-full bg-aspire-azul px-2 py-0.5 text-xs font-bold text-white">
                    Predeterminada
                  </span>
                ) : null}
              </p>
              <p className="text-sm text-aspire-noche">{d.linea}</p>
              {d.referencia ? <p className="text-sm text-noche-4">{d.referencia}</p> : null}
              <p className="text-sm text-noche-4">
                {d.distrito}, {d.provincia}, {d.departamento} · {d.telefono}
              </p>
              {d.ubigeo ? null : (
                <p className="mt-2 text-sm font-bold text-red-700">
                  Elige el distrito de esta dirección (botón Editar) para poder usarla en un pedido.
                </p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <Link href={`/cuenta/direcciones/${d.id}`} prefetch={false} className={BOTON_CHICO}>
                  Editar
                </Link>
                {d.predeterminada ? null : (
                  <form action={predeterminarDireccion}>
                    <input type="hidden" name="id" value={d.id} />
                    <button type="submit" className={BOTON_CHICO}>
                      Usar como predeterminada
                    </button>
                  </form>
                )}
                <form action={eliminarDireccionDeCuenta}>
                  <input type="hidden" name="id" value={d.id} />
                  <button type="submit" className={`${BOTON_CHICO} border-red-700 text-red-700`}>
                    Eliminar
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
      {lista.length < MAX_DIRECCIONES ? (
        <Link href="/cuenta/direcciones/nueva" prefetch={false} className={ENLACE}>
          Agregar una dirección
        </Link>
      ) : (
        <p className="text-sm text-noche-4">
          Llegaste al máximo de {MAX_DIRECCIONES} direcciones. Elimina alguna para agregar otra.
        </p>
      )}
    </MarcoCuenta>
  );
}
