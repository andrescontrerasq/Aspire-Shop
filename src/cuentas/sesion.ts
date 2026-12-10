import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cuentasDisponibles, obtenerAuth } from "./servidor";
import { superaElTopeAbsoluto } from "./tope-sesion";

// Lectura de la sesión desde páginas y acciones del servidor. La identidad de la cliente sale
// siempre de aquí, nunca de un parámetro del formulario o de la URL (ADR 0004 y 0007).

export type ClienteEnSesion = { id: string; nombre: string; correo: string };

export async function obtenerSesion(): Promise<ClienteEnSesion | null> {
  if (!cuentasDisponibles()) return null;
  const auth = obtenerAuth();
  const cabeceras = await headers();
  const datos = await auth.api.getSession({ headers: cabeceras });
  if (!datos) return null;

  if (superaElTopeAbsoluto(new Date(datos.session.createdAt))) {
    // Se revoca en el servidor; la cookie vieja ya no sirve.
    await auth.api
      .revokeSession({ headers: cabeceras, body: { token: datos.session.token } })
      .catch(() => undefined);
    return null;
  }
  return { id: datos.user.id, nombre: datos.user.name, correo: datos.user.email };
}

/** Para páginas que exigen sesión: sin ella manda a ingresar. */
export async function requerirSesion(): Promise<ClienteEnSesion> {
  const cliente = await obtenerSesion();
  if (!cliente) redirect("/cuenta/ingresar");
  return cliente;
}
