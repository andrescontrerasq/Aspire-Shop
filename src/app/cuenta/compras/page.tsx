import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Desvincular, FormularioVincular } from "@/componentes/compras/FormulariosDeVinculo";
import { ListaDeCompras } from "@/componentes/compras/ListaDeCompras";
import { MarcoCuenta } from "@/componentes/cuenta/MarcoCuenta";
import { ENLACE, VolverACuenta } from "@/componentes/cuenta/piezas";
import { esquemaParametros } from "@/compras/formulario";
import { MENSAJE_ERP_NO_RESPONDE, MENSAJE_LIMITE } from "@/compras/mensajes";
import { clienteErpDeCompras, puedeVerCompras } from "@/compras/servidor";
import { leerCompras } from "@/compras/vinculo";
import { obtenerPerfil } from "@/cuentas/perfil";
import { requerirSesion } from "@/cuentas/sesion";
import { baseDeDatos } from "@/db/servidor";

export const metadata: Metadata = { title: "Mis compras" };

// Todo lo que compró la clienta con su documento, en tienda, por mensaje y en la web. Se pide al ERP
// en cada visita, siempre con la cuenta de la sesión, y no se guarda nada en la tienda.
export default async function PaginaCompras({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const cliente = await requerirSesion();
  const parametros = esquemaParametros.parse(await searchParams);
  return (
    <MarcoCuenta titulo="Mis compras" ancho="medio">
      <VolverACuenta />
      {await contenido(cliente.id, parametros)}
    </MarcoCuenta>
  );
}

async function contenido(
  clienteId: string,
  { cursor, codigo, listo }: ReturnType<typeof esquemaParametros.parse>,
): Promise<ReactNode> {
  if (!puedeVerCompras(clienteId)) return <Aviso>{MENSAJE_LIMITE}</Aviso>;
  const erp = clienteErpDeCompras();
  const r = erp ? await leerCompras(erp, clienteId, cursor) : ({ tipo: "falla" } as const);
  if (r.tipo === "falla") return <Aviso>{MENSAJE_ERP_NO_RESPONDE}</Aviso>;

  if (r.tipo === "sin_vinculo") {
    const perfil = await obtenerPerfil(baseDeDatos(), clienteId);
    return (
      <>
        <p className="mb-6 text-base text-aspire-noche">
          Mira aquí lo que compraste en nuestras tiendas, por mensaje y en la web. Para cuidar tus
          datos, enviaremos un código al correo que registraste al comprar en tienda.
        </p>
        <FormularioVincular documento={perfil?.documento ?? null} conCodigo={codigo} />
      </>
    );
  }

  const { compras, siguiente } = r.pagina;
  return (
    <div className="flex flex-col gap-6">
      {listo ? (
        <p role="status" className="text-base font-bold text-aspire-azul">
          Listo: aquí están las compras de tu documento.
        </p>
      ) : null}
      {compras.length > 0 ? (
        <ListaDeCompras compras={compras} />
      ) : (
        <p className="text-base text-aspire-noche">Todavía no hay compras con tu documento.</p>
      )}
      {cursor !== null || siguiente !== null ? (
        <nav aria-label="Páginas de compras" className="flex justify-between gap-4 text-sm">
          {cursor === null ? null : (
            <Link href="/cuenta/compras" prefetch={false} className={ENLACE}>
              ← Más recientes
            </Link>
          )}
          {siguiente === null ? null : (
            <Link
              href={`/cuenta/compras?${new URLSearchParams({ cursor: siguiente })}`}
              prefetch={false}
              className={`ml-auto ${ENLACE}`}
            >
              Compras anteriores →
            </Link>
          )}
        </nav>
      ) : null}
      <Desvincular />
    </div>
  );
}

function Aviso({ children }: { children: string }) {
  return (
    <p role="alert" className="text-base text-aspire-noche">
      {children}
    </p>
  );
}
