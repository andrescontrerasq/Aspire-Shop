"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ipDelVisitante } from "@/busqueda/ip";
import { entorno } from "@/config/servidor";
import { baseDeDatos } from "@/db/servidor";
import { llevarFavoritosALaCuenta } from "@/favoritos/servidor";
import { CABECERA_IP } from "./auth";
import { contextoDeRegistro } from "./consentimientos";
import { errorDeContrasena } from "./contrasena";
import { ESTADO_CUENTA_INICIAL, type EstadoCuenta } from "./estado";
import { registrarIntento } from "./limite-intentos";
import {
  estadoDeError,
  mensajeDeIngreso,
  MENSAJE_DEMASIADOS_INTENTOS,
  MENSAJE_ENLACE_INVALIDO,
  MENSAJE_FALLO_GENERAL,
  MENSAJE_NO_DISPONIBLE,
} from "./mensajes";
import { esquemaIngreso, esquemaRegistro } from "./registro";
import { cuentasDisponibles, obtenerAuth } from "./servidor";

// Acciones de los formularios de cuenta (ADR 0007). Son formularios: funcionan sin JavaScript y
// Next comprueba el origen. Nunca se registra en logs lo que escribió la persona ni sus errores
// crudos (correo, contraseña): son datos personales (Ley 29733).

const DESPUES_DE_VERIFICAR = "/cuenta/ingresar?verificado=1";
const DESPUES_DE_RECUPERAR = "/cuenta/nueva-contrasena";

// Límite por IP de cada acción (el de la biblioteca solo rige en su ruta HTTP). El límite por
// correo vive en el gancho de Better Auth.
const LIMITES_POR_IP = {
  registro: { max: 10, ventanaSegundos: 60 * 60 },
  ingreso: { max: 20, ventanaSegundos: 15 * 60 },
  recuperacion: { max: 10, ventanaSegundos: 60 * 60 },
  restablecer: { max: 10, ventanaSegundos: 60 * 60 },
} as const;

async function cabecerasConIp(): Promise<{ cabeceras: Headers; ip: string }> {
  const recibidas = await headers();
  const ip = ipDelVisitante(recibidas.get("x-forwarded-for"), entorno.PROXIES_CONFIABLES);
  const cabeceras = new Headers(recibidas);
  cabeceras.set(CABECERA_IP, ip);
  return { cabeceras, ip };
}

async function dentroDelLimite(accion: keyof typeof LIMITES_POR_IP, ip: string): Promise<boolean> {
  return registrarIntento(baseDeDatos(), `ip:${accion}:${ip}`, LIMITES_POR_IP[accion]);
}

function textoDe(formData: FormData, campo: string): string {
  const valor = formData.get(campo);
  return typeof valor === "string" ? valor : "";
}

function conGeneral(general: string, valores: Record<string, string> = {}): EstadoCuenta {
  return { ...ESTADO_CUENTA_INICIAL, general, valores };
}

// Mensajes de Zod por campo (vienen en inglés salvo los propios): se usa uno genérico.
function erroresDeZod(error: z.ZodError, propios: ReadonlySet<string>): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const problema of error.issues) {
    const campo = String(problema.path[0] ?? "general");
    if (errores[campo]) continue;
    errores[campo] = propios.has(campo) ? problema.message : "Revisa este campo.";
  }
  return errores;
}

const CAMPOS_CON_MENSAJE_PROPIO = new Set(["contrasena", "aceptaPrivacidad", "correo"]);

export async function registrar(
  _anterior: EstadoCuenta,
  formData: FormData,
): Promise<EstadoCuenta> {
  const valores = { nombre: textoDe(formData, "nombre"), correo: textoDe(formData, "correo") };
  if (!cuentasDisponibles()) return conGeneral(MENSAJE_NO_DISPONIBLE, valores);

  const entrada = esquemaRegistro.safeParse(Object.fromEntries(formData));
  if (!entrada.success) {
    const errores = erroresDeZod(entrada.error, CAMPOS_CON_MENSAJE_PROPIO);
    // Zod no corre la política de contraseña si otro campo falla: se agrega para mostrar todo junto.
    if (!errores.contrasena) {
      const problema = errorDeContrasena(textoDe(formData, "contrasena"), {
        correo: valores.correo,
        nombre: valores.nombre,
      });
      if (problema) errores.contrasena = problema;
    }
    return { ...ESTADO_CUENTA_INICIAL, errores, valores };
  }

  const { cabeceras, ip } = await cabecerasConIp();
  if (!(await dentroDelLimite("registro", ip))) {
    return conGeneral(MENSAJE_DEMASIADOS_INTENTOS, valores);
  }

  const { nombre, correo, contrasena, aceptaContacto } = entrada.data;
  try {
    // El consentimiento se guarda al crear la cuenta (gancho de Better Auth). La respuesta es la
    // misma si el correo ya tenía cuenta: a ese dueño le llega un aviso aparte.
    await contextoDeRegistro.run({ aceptaContacto }, () =>
      obtenerAuth().api.signUpEmail({
        headers: cabeceras,
        body: {
          name: nombre,
          email: correo,
          password: contrasena,
          callbackURL: DESPUES_DE_VERIFICAR,
        },
      }),
    );
  } catch (error) {
    if (estadoDeError(error) === 429) return conGeneral(MENSAJE_DEMASIADOS_INTENTOS, valores);
    console.error("[cuentas] fallo al registrar una cuenta");
    return conGeneral(MENSAJE_FALLO_GENERAL, valores);
  }
  redirect("/cuenta/revisa-tu-correo");
}

export async function ingresar(_anterior: EstadoCuenta, formData: FormData): Promise<EstadoCuenta> {
  const valores = { correo: textoDe(formData, "correo") };
  if (!cuentasDisponibles()) return conGeneral(MENSAJE_NO_DISPONIBLE, valores);

  const entrada = esquemaIngreso.safeParse(Object.fromEntries(formData));
  if (!entrada.success) return conGeneral(mensajeDeIngreso(null), valores);

  const { cabeceras, ip } = await cabecerasConIp();
  if (!(await dentroDelLimite("ingreso", ip))) {
    return conGeneral(MENSAJE_DEMASIADOS_INTENTOS, valores);
  }

  const auth = obtenerAuth();
  let clienteId: string;
  try {
    const ingreso = await auth.api.signInEmail({
      headers: cabeceras,
      body: { email: entrada.data.correo, password: entrada.data.contrasena },
    });
    clienteId = ingreso.user.id;
  } catch (error) {
    const estado = estadoDeError(error);
    if (estado === 403) {
      // Contraseña correcta pero correo sin confirmar: se reenvía el enlace.
      await auth.api
        .sendVerificationEmail({
          headers: cabeceras,
          body: { email: entrada.data.correo, callbackURL: DESPUES_DE_VERIFICAR },
        })
        .catch(() => undefined);
    }
    return conGeneral(mensajeDeIngreso(estado), valores);
  }
  await llevarFavoritosALaCuenta(clienteId);
  redirect("/cuenta");
}

export async function salir(): Promise<void> {
  if (cuentasDisponibles()) {
    await obtenerAuth()
      .api.signOut({ headers: await headers() })
      .catch(() => undefined);
  }
  redirect("/");
}

export async function pedirRecuperacion(
  _anterior: EstadoCuenta,
  formData: FormData,
): Promise<EstadoCuenta> {
  const valores = { correo: textoDe(formData, "correo") };
  if (!cuentasDisponibles()) return conGeneral(MENSAJE_NO_DISPONIBLE, valores);

  const entrada = z
    .object({ correo: esquemaIngreso.shape.correo })
    .safeParse(Object.fromEntries(formData));
  if (!entrada.success) {
    return {
      ...ESTADO_CUENTA_INICIAL,
      errores: { correo: "Escribe un correo válido." },
      valores,
    };
  }

  const { cabeceras, ip } = await cabecerasConIp();
  if (!(await dentroDelLimite("recuperacion", ip))) {
    return conGeneral(MENSAJE_DEMASIADOS_INTENTOS, valores);
  }

  try {
    await obtenerAuth().api.requestPasswordReset({
      headers: cabeceras,
      body: { email: entrada.data.correo, redirectTo: DESPUES_DE_RECUPERAR },
    });
  } catch (error) {
    // Un límite por correo llega como 429; cualquier otro fallo se oculta: la respuesta es la
    // misma exista o no la cuenta.
    if (estadoDeError(error) === 429) return conGeneral(MENSAJE_DEMASIADOS_INTENTOS, valores);
  }
  return {
    ...ESTADO_CUENTA_INICIAL,
    exito:
      "Si ese correo tiene una cuenta, te enviamos un enlace para elegir una contraseña nueva. Vence en 1 hora.",
  };
}

const esquemaRestablecer = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{8,128}$/),
  nueva: z.string(),
  confirmar: z.string(),
});

export async function restablecer(
  _anterior: EstadoCuenta,
  formData: FormData,
): Promise<EstadoCuenta> {
  if (!cuentasDisponibles()) return conGeneral(MENSAJE_NO_DISPONIBLE);

  const entrada = esquemaRestablecer.safeParse(Object.fromEntries(formData));
  if (!entrada.success) return conGeneral(MENSAJE_ENLACE_INVALIDO);
  const { token, nueva, confirmar } = entrada.data;

  if (nueva !== confirmar) {
    return { ...ESTADO_CUENTA_INICIAL, errores: { confirmar: "Las contraseñas no coinciden." } };
  }
  const problema = errorDeContrasena(nueva, { correo: "", nombre: "" });
  if (problema) return { ...ESTADO_CUENTA_INICIAL, errores: { nueva: problema } };

  const { cabeceras, ip } = await cabecerasConIp();
  if (!(await dentroDelLimite("restablecer", ip))) return conGeneral(MENSAJE_DEMASIADOS_INTENTOS);

  try {
    await obtenerAuth().api.resetPassword({
      headers: cabeceras,
      body: { newPassword: nueva, token },
    });
  } catch (error) {
    const estado = estadoDeError(error);
    return conGeneral(estado === 429 ? MENSAJE_DEMASIADOS_INTENTOS : MENSAJE_ENLACE_INVALIDO);
  }
  redirect("/cuenta/ingresar?restablecida=1");
}
