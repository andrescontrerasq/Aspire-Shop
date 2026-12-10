import { eq, sql } from "drizzle-orm";
import type { BaseDeDatos } from "@/db/cliente";
import { clientesWeb, consentimientos, perfilesCliente } from "@/db/esquema";
import { VERSION_POLITICA_PRIVACIDAD } from "./consentimiento";
import { consentimientoVigente } from "./consentimientos";
import type { TipoDocumentoCliente } from "./documento";

// Perfil de la cuenta: nombre, documento y consentimiento de contacto. Cada función recibe el id de
// la cliente que sale de la sesión; nunca uno que venga de un formulario (ADR 0007).

export type PerfilCliente = {
  nombre: string;
  correo: string;
  documento: { tipo: TipoDocumentoCliente; numero: string } | null;
  aceptaContacto: boolean;
};

export async function obtenerPerfil(
  db: BaseDeDatos,
  clienteId: string,
): Promise<PerfilCliente | null> {
  const [cliente] = await db
    .select({ nombre: clientesWeb.name, correo: clientesWeb.email })
    .from(clientesWeb)
    .where(eq(clientesWeb.id, clienteId));
  if (!cliente) return null;
  const [perfil] = await db
    .select()
    .from(perfilesCliente)
    .where(eq(perfilesCliente.clienteId, clienteId));
  return {
    nombre: cliente.nombre,
    correo: cliente.correo,
    documento: perfil
      ? { tipo: perfil.tipoDocumento as TipoDocumentoCliente, numero: perfil.numeroDocumento }
      : null,
    aceptaContacto: await consentimientoVigente(db, clienteId, "contacto_comercial"),
  };
}

export async function actualizarNombre(
  db: BaseDeDatos,
  clienteId: string,
  nombre: string,
): Promise<void> {
  await db
    .update(clientesWeb)
    .set({ name: nombre, updatedAt: new Date() })
    .where(eq(clientesWeb.id, clienteId));
}

export async function guardarDocumento(
  db: BaseDeDatos,
  clienteId: string,
  documento: { tipoDocumento: TipoDocumentoCliente; numeroDocumento: string },
): Promise<void> {
  await db
    .insert(perfilesCliente)
    .values({
      clienteId,
      tipoDocumento: documento.tipoDocumento,
      numeroDocumento: documento.numeroDocumento,
    })
    .onConflictDoUpdate({
      target: perfilesCliente.clienteId,
      set: {
        tipoDocumento: documento.tipoDocumento,
        numeroDocumento: documento.numeroDocumento,
        actualizadoEn: sql`now()`,
      },
    });
}

/**
 * Cambia el consentimiento de contacto comercial. Es una fila nueva con su fecha: la anterior no se
 * edita. Si no cambia nada, no agrega fila. La privacidad no se revoca aquí: retirarla es eliminar
 * la cuenta.
 */
export async function cambiarConsentimientoContacto(
  db: BaseDeDatos,
  clienteId: string,
  otorgado: boolean,
): Promise<void> {
  if ((await consentimientoVigente(db, clienteId, "contacto_comercial")) === otorgado) return;
  await db.insert(consentimientos).values({
    clienteId,
    finalidad: "contacto_comercial",
    otorgado,
    versionTexto: VERSION_POLITICA_PRIVACIDAD,
  });
}
