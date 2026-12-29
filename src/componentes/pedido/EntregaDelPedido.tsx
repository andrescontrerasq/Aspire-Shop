import Link from "next/link";
import { ANILLO, ENLACE } from "@/componentes/cuenta/piezas";

// Envío a domicilio o recojo en tienda. Todo son enlaces: cada elección vuelve a cotizar en el servidor.

export type OpcionTienda = {
  id: string;
  nombre: string;
  direccion: string;
  horario: string | null;
  disponible: boolean;
};

export type EntregaElegida =
  | {
      tipo: "despacho";
      direcciones: Array<{ id: string; texto: string }>;
      elegida: string | null;
    }
  | { tipo: "recojo"; tiendas: OpcionTienda[]; elegida: string | null; telefono: string };

const TARJETA = "block rounded-xl bg-white p-3 text-sm";
const ELEGIDA = `${TARJETA} border-2 border-aspire-azul`;
const ELEGIBLE = `${TARJETA} border border-noche-4 hover:border-aspire-azul ${ANILLO}`;

function Modo({ href, texto, activo }: { href: string; texto: string; activo: boolean }) {
  return (
    <Link
      href={href}
      prefetch={false}
      aria-current={activo ? "true" : undefined}
      className={`flex min-h-11 flex-1 items-center justify-center rounded-full border-2 border-aspire-azul px-4 py-2 text-center text-sm font-bold ${ANILLO} ${
        activo ? "bg-aspire-azul text-white" : "bg-white text-aspire-azul"
      }`}
    >
      {texto}
    </Link>
  );
}

function Direcciones({ direcciones, elegida }: Extract<EntregaElegida, { tipo: "despacho" }>) {
  return (
    <>
      {direcciones.length === 0 ? (
        <p className="text-sm">Necesitas una dirección con su distrito para pedir el envío.</p>
      ) : null}
      <ul className="flex flex-col gap-2">
        {direcciones.map((d) => (
          <li key={d.id}>
            {d.id === elegida ? (
              <p className={`${ELEGIDA} font-bold`}>{d.texto}</p>
            ) : (
              <Link href={`/checkout?direccion=${d.id}`} prefetch={false} className={ELEGIBLE}>
                {d.texto}
              </Link>
            )}
          </li>
        ))}
      </ul>
      <Link
        href="/cuenta/direcciones"
        prefetch={false}
        className={`${ENLACE} mt-2 inline-block text-sm`}
      >
        {direcciones.length === 0 ? "Ir a mis direcciones" : "Administrar direcciones"}
      </Link>
    </>
  );
}

function Tiendas({ tiendas, elegida }: Extract<EntregaElegida, { tipo: "recojo" }>) {
  return (
    <ul className="flex flex-col gap-2">
      {tiendas.map((t) => {
        const datos = (
          <>
            <span className="block font-bold">{t.nombre}</span>
            <span className="block">{t.direccion}</span>
            {t.horario ? <span className="block">{t.horario}</span> : null}
          </>
        );
        return (
          <li key={t.id}>
            {!t.disponible ? (
              <div className={`${TARJETA} border border-dashed border-noche-4`}>
                {datos}
                <span className="mt-1 block font-bold">No tiene todo tu pedido</span>
              </div>
            ) : t.id === elegida ? (
              <div className={ELEGIDA}>
                {datos}
                <span className="mt-1 block font-bold text-aspire-azul">Recoges aquí</span>
              </div>
            ) : (
              <Link
                href={`/checkout?entrega=recojo&tienda=${t.id}`}
                prefetch={false}
                className={ELEGIBLE}
              >
                {datos}
                <span className="mt-1 block font-bold text-aspire-azul underline">
                  Recoger aquí
                </span>
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function EntregaDelPedido({ entrega }: { entrega: EntregaElegida }) {
  return (
    <section aria-labelledby="titulo-entrega">
      <h2 id="titulo-entrega" className="mb-2 text-lg font-bold text-aspire-azul">
        ¿Cómo lo recibes?
      </h2>
      <div className="mb-3 flex gap-2">
        <Modo
          href="/checkout?entrega=despacho"
          texto="Envío a domicilio"
          activo={entrega.tipo === "despacho"}
        />
        <Modo
          href="/checkout?entrega=recojo"
          texto="Recojo en tienda"
          activo={entrega.tipo === "recojo"}
        />
      </div>
      {entrega.tipo === "despacho" ? <Direcciones {...entrega} /> : <Tiendas {...entrega} />}
    </section>
  );
}
