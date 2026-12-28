"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { clienteErpDeCompras } from "@/compras/servidor";
import { quitarVinculo } from "@/compras/vinculo";
import { baseDeDatos } from "@/db/servidor";
import {
  actualizarDireccion,
  crearDireccion,
  eliminarDireccion,
  marcarPredeterminada,
} from "./direcciones";
import { esquemaDireccion } from "./direccion";
import { ESTADO_CUENTA_INICIAL, type EstadoCuenta } from "./estado";
import {
  estadoDeError,
  MENSAJE_DEMASIADOS_INTENTOS,
  MENSAJE_FALLO_GENERAL,
  MENSAJE_NO_DISPONIBLE,
} from "./mensajes";
import { actualizarNombre, cambiarConsentimientoContacto, guardarDocumento } from "./perfil";
import {
  esquemaConsentimientoContacto,
  esquemaDocumentoCliente,
  esquemaNombre,
} from "./perfil-esquema";
import { requerirSesion } from "./sesion";
import { cuentasDisponibles, obtenerAuth } from "./servidor";
import { cabecerasConIp, dentroDelLimite, esUuid, textoDe } from "./solicitud";

// Acciones del área «Mi cuenta». Cada una toma el id de la cliente de la SESIÓN (nunca del
// formulario) y lo pasa a los servicios, que lo ponen en cada consulta (ADR 0004 y 0007). Nunca se
// registra en logs lo que escribió la persona: son datos personales (Ley 29733).

const LIMITE_ELIMINAR = { max: 5, ventanaSegundos: 60 * 60 };

function mensajeDeZod(error: { issues: { path: PropertyKey[]; message: string }[] }) {
  const errores: Record<string, string> = {};
  for (const problema of error.issues) {
    const campo = String(problema.path[0] ?? "general");
    errores[campo] ??= problema.message.startsWith("El número")
      ? problema.message
      : "Revisa este campo.";
  }
  return errores;
}

function exito(mensaje: string, valores: Record<string, string> = {}): EstadoCuenta {
  return { ...ESTADO_CUENTA_INICIAL, exito: mensaje, valores };
}

export async function guardarNombre(
  _anterior: EstadoCuenta,
  formData: FormData,
): Promise<EstadoCuenta> {
  const cliente = await requerirSesion();
  const entrada = esquemaNombre.safeParse(Object.fromEntries(formData));
  const valores = { nombre: textoDe(formData, "nombre") };
  if (!entrada.success) {
    return {
      ...ESTADO_CUENTA_INICIAL,
      errores: { nombre: "Escribe tu nombre (2 a 120 letras)." },
      valores,
    };
  }
  await actualizarNombre(baseDeDatos(), cliente.id, entrada.data.nombre);
  return exito("Guardamos tu nombre.", { nombre: entrada.data.nombre });
}

export async function guardarDocumentoDeCuenta(
  _anterior: EstadoCuenta,
  formData: FormData,
): Promise<EstadoCuenta> {
  const cliente = await requerirSesion();
  const valores = {
    tipoDocumento: textoDe(formData, "tipoDocumento"),
    numeroDocumento: textoDe(formData, "numeroDocumento"),
  };
  const entrada = esquemaDocumentoCliente.safeParse(Object.fromEntries(formData));
  if (!entrada.success) {
    return { ...ESTADO_CUENTA_INICIAL, errores: mensajeDeZod(entrada.error), valores };
  }
  await guardarDocumento(baseDeDatos(), cliente.id, entrada.data);
  return exito("Guardamos tu documento.", entrada.data);
}

export async function guardarContacto(
  _anterior: EstadoCuenta,
  formData: FormData,
): Promise<EstadoCuenta> {
  const cliente = await requerirSesion();
  const entrada = esquemaConsentimientoContacto.parse(Object.fromEntries(formData));
  await cambiarConsentimientoContacto(baseDeDatos(), cliente.id, entrada.aceptaContacto);
  return exito(
    entrada.aceptaContacto
      ? "Te enviaremos ofertas y novedades. Puedes cambiarlo cuando quieras."
      : "No te enviaremos ofertas ni novedades.",
  );
}

export async function guardarDireccion(
  _anterior: EstadoCuenta,
  formData: FormData,
): Promise<EstadoCuenta> {
  const cliente = await requerirSesion();
  const id = textoDe(formData, "id");
  const valores: Record<string, string> = {};
  for (const campo of ["id", "destinatario", "linea", "referencia", "ubigeo", "telefono"]) {
    valores[campo] = textoDe(formData, campo);
  }

  const entrada = esquemaDireccion.safeParse(Object.fromEntries(formData));
  if (!entrada.success || (id !== "" && !esUuid(id))) {
    const errores: Record<string, string> = {};
    if (!entrada.success) {
      for (const problema of entrada.error.issues) {
        const campo = String(problema.path[0] ?? "general");
        errores[campo] ??=
          campo === "telefono" || campo === "ubigeo" ? problema.message : "Revisa este campo.";
      }
    }
    return { ...ESTADO_CUENTA_INICIAL, errores, valores };
  }

  const db = baseDeDatos();
  if (id === "") {
    const resultado = await crearDireccion(db, cliente.id, entrada.data);
    if (!resultado.ok) {
      return {
        ...ESTADO_CUENTA_INICIAL,
        general: "Llegaste al máximo de direcciones. Elimina alguna para agregar otra.",
        valores,
      };
    }
  } else if (!(await actualizarDireccion(db, cliente.id, id, entrada.data))) {
    return { ...ESTADO_CUENTA_INICIAL, general: "No encontramos esa dirección.", valores };
  }
  redirect("/cuenta/direcciones");
}

export async function eliminarDireccionDeCuenta(formData: FormData): Promise<void> {
  const cliente = await requerirSesion();
  const id = textoDe(formData, "id");
  if (esUuid(id)) await eliminarDireccion(baseDeDatos(), cliente.id, id);
  redirect("/cuenta/direcciones");
}

export async function predeterminarDireccion(formData: FormData): Promise<void> {
  const cliente = await requerirSesion();
  const id = textoDe(formData, "id");
  if (esUuid(id)) await marcarPredeterminada(baseDeDatos(), cliente.id, id);
  redirect("/cuenta/direcciones");
}

export async function eliminarCuenta(
  _anterior: EstadoCuenta,
  formData: FormData,
): Promise<EstadoCuenta> {
  const cliente = await requerirSesion();
  if (!cuentasDisponibles()) return { ...ESTADO_CUENTA_INICIAL, general: MENSAJE_NO_DISPONIBLE };
  const contrasena = textoDe(formData, "contrasena");
  if (contrasena === "" || contrasena.length > 128) {
    return { ...ESTADO_CUENTA_INICIAL, errores: { contrasena: "Escribe tu contraseña." } };
  }
  const { cabeceras, ip } = await cabecerasConIp();
  if (!(await dentroDelLimite("eliminar", ip, LIMITE_ELIMINAR))) {
    return { ...ESTADO_CUENTA_INICIAL, general: MENSAJE_DEMASIADOS_INTENTOS };
  }
  try {
    await obtenerAuth().api.deleteUser({ headers: cabeceras, body: { password: contrasena } });
  } catch (error) {
    const estado = estadoDeError(error);
    return {
      ...ESTADO_CUENTA_INICIAL,
      general:
        estado === 400 || estado === 401 || estado === 403
          ? "La contraseña no es correcta."
          : MENSAJE_FALLO_GENERAL,
    };
  }
  // Con la cuenta ya borrada, se quita su vínculo con la ficha del ERP. Si el ERP no responde, la
  // cuenta queda eliminada igual: nadie puede volver a usar ese id desde la tienda.
  after(async () => {
    const erp = clienteErpDeCompras();
    if (erp) await quitarVinculo(erp, cliente.id);
  });
  redirect("/cuenta/eliminada");
}
