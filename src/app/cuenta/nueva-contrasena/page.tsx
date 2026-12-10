import type { Metadata } from "next";
import Link from "next/link";
import { FormularioNuevaContrasena } from "@/componentes/cuenta/FormularioNuevaContrasena";
import { MarcoCuenta } from "@/componentes/cuenta/MarcoCuenta";
import { MENSAJE_ENLACE_INVALIDO } from "@/cuentas/mensajes";

export const metadata: Metadata = {
  title: "Contraseña nueva",
  // El token viaja en la URL: que no salga en el Referer hacia otros sitios.
  referrer: "no-referrer",
};

const FORMATO_TOKEN = /^[A-Za-z0-9_-]{8,128}$/;

export default async function PaginaNuevaContrasena({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token, error } = await searchParams;
  const valido = typeof token === "string" && FORMATO_TOKEN.test(token) && !error;
  return (
    <MarcoCuenta titulo="Contraseña nueva">
      {valido ? (
        <FormularioNuevaContrasena token={token} />
      ) : (
        <div className="flex flex-col gap-4">
          <p role="alert" className="text-base text-aspire-noche">
            {MENSAJE_ENLACE_INVALIDO}
          </p>
          <Link
            href="/cuenta/olvide-mi-contrasena"
            prefetch={false}
            className="font-bold text-aspire-azul underline"
          >
            Pedir un enlace nuevo
          </Link>
        </div>
      )}
    </MarcoCuenta>
  );
}
