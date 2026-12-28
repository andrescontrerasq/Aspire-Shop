"use server";

import { redirect } from "next/navigation";
import { ESTADO_CUENTA_INICIAL, type EstadoCuenta } from "@/cuentas/estado";
import { requerirSesion } from "@/cuentas/sesion";
import { textoDe } from "@/cuentas/solicitud";
import { esquemaInscripcion } from "./formulario";
import {
  MENSAJE_ERP_NO_RESPONDE,
  MENSAJE_INSCRIPCION_FALLIDA,
  MENSAJE_LIMITE,
  MENSAJE_SOLO_DNI_O_CE,
} from "./mensajes";
import { inscribir } from "./programa";
import { clienteErpDePuntos, puedeInscribirse } from "./servidor";

// Inscripción en el programa (puntos.md del ERP, sección 10). La cuenta sale de la SESIÓN y la
// aceptación queda registrada en el ERP, con la versión de los términos que vio la clienta.

const con = (cambios: Partial<EstadoCuenta>): EstadoCuenta => ({
  ...ESTADO_CUENTA_INICIAL,
  ...cambios,
});

export async function inscribirseEnPuntos(
  _anterior: EstadoCuenta,
  formData: FormData,
): Promise<EstadoCuenta> {
  const cliente = await requerirSesion();
  const entrada = esquemaInscripcion.safeParse({
    version: textoDe(formData, "version"),
    acepta: textoDe(formData, "acepta"),
  });
  if (!entrada.success) {
    return con({ errores: { acepta: "Marca la casilla para aceptar los términos." } });
  }
  const erp = clienteErpDePuntos();
  if (!erp) return con({ general: MENSAJE_ERP_NO_RESPONDE });
  if (!puedeInscribirse(cliente.id)) return con({ general: MENSAJE_LIMITE });

  const r = await inscribir(erp, cliente.id, entrada.data.version);
  if (r === "documento") return con({ general: MENSAJE_SOLO_DNI_O_CE });
  if (r === "limite") return con({ general: MENSAJE_LIMITE });
  if (r === "falla") return con({ general: MENSAJE_INSCRIPCION_FALLIDA });
  // Con otra dirección la página se pide de nuevo y empieza desde arriba.
  if (r === "inscrito") redirect("/cuenta/puntos?listo=1");
  if (r === "terminos") redirect("/cuenta/puntos?terminos=1");
  redirect("/cuenta/puntos");
}
