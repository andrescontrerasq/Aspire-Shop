import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { MarcoCuenta } from "@/componentes/cuenta/MarcoCuenta";
import { ENLACE, VolverACuenta } from "@/componentes/cuenta/piezas";
import { FormularioInscripcion } from "@/componentes/puntos/FormularioInscripcion";
import { requerirSesion } from "@/cuentas/sesion";
import { Dinero } from "@/dinero/dinero";
import { esquemaParametros } from "@/puntos/formulario";
import { MENSAJE_ERP_NO_RESPONDE, MENSAJE_LIMITE } from "@/puntos/mensajes";
import { leerPuntos } from "@/puntos/programa";
import { clienteErpDePuntos, puedeVerPuntos } from "@/puntos/servidor";
import type { PuntosCliente } from "@/reconciliacion/cliente-erp";

export const metadata: Metadata = { title: "Mis puntos" };

// Saldo e inscripción (puntos.md del ERP, sección 10). Se pide al ERP en cada visita, siempre con la
// cuenta de la sesión, y no se guarda nada en la tienda.
export default async function PaginaPuntos({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const cliente = await requerirSesion();
  const parametros = esquemaParametros.parse(await searchParams);
  return (
    <MarcoCuenta titulo="Mis puntos" ancho="medio">
      <VolverACuenta />
      {await contenido(cliente.id, parametros)}
    </MarcoCuenta>
  );
}

async function contenido(
  clienteId: string,
  { listo, terminos }: ReturnType<typeof esquemaParametros.parse>,
): Promise<ReactNode> {
  if (!puedeVerPuntos(clienteId)) return <Aviso>{MENSAJE_LIMITE}</Aviso>;
  const erp = clienteErpDePuntos();
  const r = erp ? await leerPuntos(erp, clienteId) : ({ tipo: "falla" } as const);
  if (r.tipo === "falla") return <Aviso>{MENSAJE_ERP_NO_RESPONDE}</Aviso>;
  if (r.tipo === "sin_vinculo") {
    return (
      <>
        <p className="mb-4 text-base text-aspire-noche">
          Vincula tus compras para ver tus puntos. Enviaremos un código al correo que registraste al
          comprar en tienda.
        </p>
        <Link href="/cuenta/compras" prefetch={false} className={ENLACE}>
          Vincular mis compras
        </Link>
      </>
    );
  }
  return r.puntos.inscrito === "si" ? (
    <Saldo puntos={r.puntos} recienInscrita={listo} />
  ) : (
    <Inscripcion puntos={r.puntos} cambiaron={terminos} />
  );
}

const numero = new Intl.NumberFormat("es-PE");

function Saldo({ puntos: p, recienInscrita }: { puntos: PuntosCliente; recienInscrita: boolean }) {
  return (
    <div className="flex flex-col gap-6 text-base text-aspire-noche">
      {recienInscrita ? (
        <p role="status" className="font-bold text-aspire-azul">
          Listo: ya estás en el programa. Tus próximas compras con tu documento suman puntos.
        </p>
      ) : null}
      <div className="rounded-xl border border-noche-4 bg-white p-5">
        <p className="font-display text-4xl font-bold text-aspire-azul">
          {numero.format(p.disponible)} {p.disponible === 1 ? "punto" : "puntos"}
        </p>
        <p className="mt-1">
          Valen {Dinero.desde(p.valor_disponible).formatearSoles()} de descuento.
        </p>
        {p.por_liberar > 0 ? (
          <p className="mt-3 text-sm text-noche-4">
            Tienes {numero.format(p.por_liberar)} más por liberar: podrás usarlos unos días después
            de la compra.
          </p>
        ) : null}
      </div>
      <p>
        Se usan desde {numero.format(p.minimo)} puntos, de {p.multiplo} en {p.multiplo}, y hasta el{" "}
        {p.tope_porcentaje} % de los productos de una compra.
      </p>
      <details className="text-sm">
        <summary className={`w-fit cursor-pointer ${ENLACE}`}>
          Ver los términos del programa
        </summary>
        <Terminos parrafos={p.terminos.parrafos} />
      </details>
    </div>
  );
}

function Inscripcion({ puntos, cambiaron }: { puntos: PuntosCliente; cambiaron: boolean }) {
  return (
    <div className="flex flex-col gap-6 text-base text-aspire-noche">
      {cambiaron ? (
        <p role="status" className="font-bold text-aspire-azul">
          Los términos cambiaron mientras los leías. Revísalos y vuelve a aceptarlos.
        </p>
      ) : null}
      <p>
        {puntos.inscrito === "retirado"
          ? "Te retiraste del programa de puntos. Si quieres volver, inscríbete otra vez."
          : "Inscríbete gratis para ganar puntos con tus compras y usarlos como descuento."}
      </p>
      <section aria-labelledby="titulo-terminos">
        <h2 id="titulo-terminos" className="font-display text-xl font-bold text-aspire-azul">
          Términos del programa
        </h2>
        <Terminos parrafos={puntos.terminos.parrafos} />
      </section>
      <FormularioInscripcion key={puntos.terminos.version} version={puntos.terminos.version} />
    </div>
  );
}

function Terminos({ parrafos }: { parrafos: string[] }) {
  return (
    <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-sm">
      {parrafos.map((parrafo) => (
        <li key={parrafo}>{parrafo}</li>
      ))}
    </ul>
  );
}

function Aviso({ children }: { children: string }) {
  return (
    <p role="alert" className="text-base text-aspire-noche">
      {children}
    </p>
  );
}
