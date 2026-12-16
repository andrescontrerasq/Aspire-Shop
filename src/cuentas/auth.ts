import { eq } from "drizzle-orm";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import type { BaseDeDatos } from "@/db/cliente";
import { clientesWeb, cuentasAcceso, limitesAuth, sesionesWeb, verificaciones } from "@/db/esquema";
import {
  correoDeCuentaExistente,
  correoDeRecuperacion,
  correoDeVerificacion,
} from "@/correo/plantillas";
import type { EnviadorDeCorreo, MensajeCorreo } from "@/correo/enviador";
import type { ConfigCuentas } from "./configuracion";
import { errorDeContrasena, LARGO_MAXIMO, LARGO_MINIMO } from "./contrasena";
import { contextoDeRegistro, registrarConsentimientosDeAlta } from "./consentimientos";
import { claveDeCorreo, registrarIntento } from "./limite-intentos";

// Cuentas de clientes con Better Auth (ADR 0007). Todo lo que decide la tienda está aquí: sesión
// en servidor, cookies, límites y textos. La contraseña la procesa la biblioteca (hash scrypt); este
// código nunca la guarda ni la registra.

/** Cabecera con la IP del visitante que pone nuestra ruta (no el `x-forwarded-for` crudo). */
export const CABECERA_IP = "x-ip-cliente";

const SEGUNDOS_DIA = 60 * 60 * 24;

// Límite por correo (además del de IP). Mismo mensaje exista o no la cuenta.
const LIMITES_POR_CORREO = {
  "/sign-in/email": { accion: "ingreso", max: 10, ventanaSegundos: 15 * 60 },
  "/sign-up/email": { accion: "registro", max: 5, ventanaSegundos: 60 * 60 },
  "/request-password-reset": { accion: "recuperacion", max: 3, ventanaSegundos: 60 * 60 },
  "/send-verification-email": { accion: "verificacion", max: 3, ventanaSegundos: 60 * 60 },
} as const;

function textoDe(valor: unknown): string {
  return typeof valor === "string" ? valor : "";
}

// El envío no se espera: así la respuesta tarda lo mismo exista o no la cuenta (no se puede sondear
// qué correos tienen cuenta). Un fallo se registra sin el destinatario ni el contenido.
function enviarSinEsperar(enviador: EnviadorDeCorreo, tipo: string, mensaje: MensajeCorreo) {
  void enviador.enviar(mensaje).catch(() => {
    console.error(`[cuentas] no se pudo enviar el correo de ${tipo}`);
  });
}

export function crearAuth(config: ConfigCuentas, db: BaseDeDatos) {
  const { enviador, urlSitio } = config;

  return betterAuth({
    baseURL: urlSitio,
    secret: config.secreto,
    trustedOrigins: [urlSitio],
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: clientesWeb,
        session: sesionesWeb,
        account: cuentasAcceso,
        verification: verificaciones,
        rateLimit: limitesAuth,
      },
    }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      autoSignIn: false,
      minPasswordLength: LARGO_MINIMO,
      maxPasswordLength: LARGO_MAXIMO,
      resetPasswordTokenExpiresIn: 60 * 60,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: ({ user, url }) => {
        enviarSinEsperar(
          enviador,
          "recuperación",
          correoDeRecuperacion({ para: user.email, nombre: user.name, enlace: url }),
        );
        return Promise.resolve();
      },
      onExistingUserSignUp: ({ user }) => {
        enviarSinEsperar(
          enviador,
          "cuenta existente",
          correoDeCuentaExistente({
            para: user.email,
            nombre: user.name,
            enlaceIngreso: `${urlSitio}/cuenta/ingresar`,
          }),
        );
        return Promise.resolve();
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      expiresIn: 60 * 60,
      sendVerificationEmail: ({ user, url }) => {
        enviarSinEsperar(
          enviador,
          "verificación",
          correoDeVerificacion({ para: user.email, nombre: user.name, enlace: url }),
        );
        return Promise.resolve();
      },
    },
    user: {
      // Eliminar la cuenta exige la contraseña. Solo se llama desde la acción del servidor (la ruta
      // pública no lo expone). Los datos de la cliente se borran en cascada.
      deleteUser: { enabled: true },
    },
    session: {
      // Inactividad: la sesión vence a los 7 días sin uso y se renueva como máximo una vez al día.
      expiresIn: 7 * SEGUNDOS_DIA,
      updateAge: SEGUNDOS_DIA,
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 60,
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
        "/sign-up/email": { window: 60 * 60, max: 10 },
        "/request-password-reset": { window: 60 * 60, max: 5 },
        "/send-verification-email": { window: 60 * 60, max: 5 },
        "/reset-password": { window: 60 * 60, max: 10 },
      },
    },
    advanced: {
      useSecureCookies: config.produccion,
      ipAddress: { ipAddressHeaders: [CABECERA_IP] },
      // Los id los genera PostgreSQL (uuidv7, como en el ERP): el id de la cliente viaja al ERP
      // como `cliente_web_id`, que el contrato valida como UUID.
      database: { generateId: false },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        const cuerpo = (ctx.body ?? {}) as Record<string, unknown>;

        // La misma política de contraseña que el formulario, también si la llaman directo.
        if (ctx.path === "/sign-up/email" || ctx.path === "/reset-password") {
          const nueva = textoDe(
            ctx.path === "/sign-up/email" ? cuerpo.password : cuerpo.newPassword,
          );
          const mensaje = errorDeContrasena(nueva, {
            correo: textoDe(cuerpo.email),
            nombre: textoDe(cuerpo.name),
          });
          if (mensaje) throw new APIError("BAD_REQUEST", { message: mensaje });
        }

        const regla = LIMITES_POR_CORREO[ctx.path as keyof typeof LIMITES_POR_CORREO];
        const correo = textoDe(cuerpo.email).trim();
        if (regla && correo) {
          const permitido = await registrarIntento(db, claveDeCorreo(regla.accion, correo), regla);
          if (!permitido) {
            throw new APIError("TOO_MANY_REQUESTS", {
              message: "Demasiados intentos. Inténtalo de nuevo más tarde.",
            });
          }
        }
      }),
    },
    databaseHooks: {
      user: {
        create: {
          // Todo registro lleva su consentimiento (Ley 29733): sin el contexto que fija la acción de
          // registro no se crea la cuenta. Si el consentimiento no se puede guardar, tampoco queda
          // una cuenta sin él.
          before: async () => {
            await Promise.resolve();
            if (!contextoDeRegistro.getStore()) {
              throw new APIError("FORBIDDEN", { message: "Registro no permitido." });
            }
          },
          after: async (usuario) => {
            const contexto = contextoDeRegistro.getStore();
            try {
              if (!contexto) throw new Error("Sin contexto de registro");
              await registrarConsentimientosDeAlta(db, usuario.id, contexto);
            } catch (error) {
              await db.delete(clientesWeb).where(eq(clientesWeb.id, usuario.id));
              throw error;
            }
          },
        },
      },
    },
    plugins: [nextCookies()],
  });
}

export type Auth = ReturnType<typeof crearAuth>;
