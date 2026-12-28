import { z } from "zod";
import { leerDsn } from "@/monitoreo/aviso";
import { RED_SOCIAL, normalizarCelular, urlDeRed } from "../contacto/contacto";
import { PATRON_BUCKET_R2, PATRON_CUENTA_R2 } from "../fotos/patrones-r2";
import { esRucValido } from "../legal/ruc";

// Variables de entorno validadas al arrancar (ADR 0004). Los mensajes de error nombran la
// variable pero nunca su valor: puede ser un secreto.

const secretoOpcional = z
  .string()
  .min(32, "debe tener al menos 32 caracteres")
  .optional()
  .or(z.literal("").transform(() => undefined));

// Entero opcional con rango; vacío o ausente usa el valor por defecto.
const entero = (defecto: number, minimo: number, maximo: number) =>
  z
    .string()
    .optional()
    .transform((valor) => (valor === undefined || valor === "" ? defecto : Number(valor)))
    .pipe(z.number().int().min(minimo).max(maximo));

// Texto opcional: vacío o ausente es undefined.
const textoOpcional = (esquemaTexto: z.ZodType<string, string>) =>
  z
    .string()
    .optional()
    .transform((valor) => (valor === undefined || valor.trim() === "" ? undefined : valor.trim()))
    .pipe(esquemaTexto.optional());

const esquema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z
      .string()
      .refine((valor) => /^postgres(ql)?:\/\//.test(valor), "debe ser una URL de PostgreSQL"),
    SITE_URL: z.url(),
    // Solo la tienda publicada se indexa; staging y local nunca (aunque corran en producción).
    SITE_INDEXABLE: z
      .enum(["true", "false"])
      .default("false")
      .transform((valor) => valor === "true"),
    // Secretos que firman los eventos del ERP (spec 4.3). Dos a la vez para poder rotarlos.
    // Si falta el actual, el receptor responde 503 y no procesa nada.
    EVENTOS_SECRETO_ACTUAL: secretoOpcional,
    EVENTOS_SECRETO_ANTERIOR: secretoOpcional,
    // API del ERP (spec tienda.md, sección 5): la usa la reconciliación nocturna. El token es el
    // de servicio que crea `pnpm db:token-tienda crear` en el ERP. Sin ellos no se reconcilia.
    ERP_API_URL: textoOpcional(z.url()),
    ERP_API_TOKEN: textoOpcional(
      z
        .string()
        .min(32, "debe tener al menos 32 caracteres")
        .regex(/^\S+$/, "no debe tener espacios"),
    ),
    // Pedido y reserva en la web (W5). Apagado hasta que exista el pago (W6): sin él, la reserva
    // de 30 minutos solo vencería.
    PEDIDOS_WEB_ACTIVOS: z
      .enum(["true", "false", ""])
      .default("false")
      .transform((valor) => valor === "true"),
    // Intentos de pedido por minuto: por cuenta y en total (el ERP admite 20 por minuto).
    CHECKOUT_LIMITE_POR_MINUTO: entero(5, 1, 1_000),
    CHECKOUT_LIMITE_GLOBAL_POR_MINUTO: entero(20, 1, 100_000),
    // Formularios de pago por minuto: por cuenta y en total (el ERP admite 20 por minuto).
    PAGO_LIMITE_POR_MINUTO: entero(10, 1, 1_000),
    PAGO_LIMITE_GLOBAL_POR_MINUTO: entero(20, 1, 100_000),
    // Consultas de «Mis compras» y «Mis puntos» por minuto en total, cada una (el ERP admite 60).
    HISTORIAL_LIMITE_GLOBAL_POR_MINUTO: entero(50, 1, 100_000),
    // Códigos de canje de puntos pedidos o quitados por minuto en total (el ERP admite 20).
    CANJE_LIMITE_GLOBAL_POR_MINUTO: entero(18, 1, 100_000),
    // Cuentas de clientes (ADR 0007). El secreto firma cookies y enlaces; el correo sale por Resend o,
    // solo fuera de producción, por un simulador. Si falta algo en producción, las cuentas no se
    // habilitan (ver `configurarCuentas`); el resto de la tienda sigue funcionando.
    AUTH_SECRETO: secretoOpcional,
    CORREO_PROVEEDOR: z.enum(["simulador", "resend"]).default("simulador"),
    RESEND_API_KEY: textoOpcional(z.string().regex(/^\S+$/, "no debe tener espacios")),
    CORREO_REMITENTE: textoOpcional(z.string().max(200)),
    // Fotos de producto descargadas del ERP (ADR 0008): carpeta local (desarrollo) o bucket R2 propio
    // de la tienda (producción). Con `r2` hacen falta las cuatro variables R2_*.
    FOTOS_ALMACEN: z.enum(["carpeta", "r2"]).default("carpeta"),
    FOTOS_CARPETA: textoOpcional(z.string().max(300)),
    R2_CUENTA_ID: textoOpcional(z.string().regex(PATRON_CUENTA_R2, "formato inválido")),
    R2_BUCKET_FOTOS: textoOpcional(z.string().regex(PATRON_BUCKET_R2, "formato inválido")),
    R2_ACCESS_KEY_ID: textoOpcional(z.string().regex(/^\S+$/, "no debe tener espacios")),
    R2_SECRET_ACCESS_KEY: textoOpcional(z.string().regex(/^\S+$/, "no debe tener espacios")),
    // Cuántos proxies de confianza hay delante (Caddy = 1; con un CDN delante de Caddy = 2). La IP
    // del visitante se toma de `x-forwarded-for` contando desde la derecha.
    PROXIES_CONFIABLES: entero(1, 1, 5),
    // Límite de búsquedas por minuto: por visitante y entre todos (ADR 0004).
    BUSQUEDA_LIMITE_POR_MINUTO: entero(30, 1, 10_000),
    BUSQUEDA_LIMITE_GLOBAL_POR_MINUTO: entero(600, 1, 1_000_000),
    // Límite de envíos del Libro de Reclamaciones por minuto: por visitante y en total.
    RECLAMOS_LIMITE_POR_MINUTO: entero(3, 1, 1_000),
    RECLAMOS_LIMITE_GLOBAL_POR_MINUTO: entero(30, 1, 100_000),
    // Consultas de cupón al ERP por minuto: por visitante y en total (evita adivinar códigos). El ERP
    // admite 60 de disponibilidad y 60 de envío para toda la tienda: el carrito usa hasta 30 de cada
    // una y `/checkout` tiene aparte otras tantas, para que el carrito no deje sin comprar.
    CUPON_LIMITE_POR_MINUTO: entero(20, 1, 10_000),
    CUPON_LIMITE_GLOBAL_POR_MINUTO: entero(30, 1, 1_000_000),
    // Cotizaciones de envío al ERP por minuto: por visitante y en total, y lo mismo para `/checkout`.
    ENVIO_LIMITE_POR_MINUTO: entero(30, 1, 10_000),
    ENVIO_LIMITE_GLOBAL_POR_MINUTO: entero(30, 1, 1_000_000),
    // Avisos de errores a Sentry (docs/guias/monitoreo.md). Sin él no se envía nada.
    SENTRY_DSN: textoOpcional(
      z
        .string()
        .refine((v) => leerDsn(v) !== null, "debe ser https://<clave>@<servidor>/<proyecto>"),
    ),
    // Datos de la empresa para las páginas legales. Los da la empresa; si faltan, las páginas lo
    // avisan y no se publica.
    EMPRESA_RAZON_SOCIAL: textoOpcional(z.string().max(200)),
    EMPRESA_RUC: textoOpcional(z.string().refine(esRucValido, "RUC inválido")),
    EMPRESA_DOMICILIO: textoOpcional(z.string().max(300)),
    EMPRESA_CORREO: textoOpcional(z.email()),
    // Contacto público: WhatsApp (celular peruano) y redes (https, del dominio de cada red). Opcionales:
    // sin ellos los botones quedan como marcadores y el pie no los muestra.
    WHATSAPP_NUMERO: textoOpcional(
      z.string().refine((v) => normalizarCelular(v) !== null, "celular peruano inválido"),
    ),
    INSTAGRAM_URL: textoOpcional(
      z
        .string()
        .refine((v) => urlDeRed(v, RED_SOCIAL.INSTAGRAM_URL.dominio) !== null, "URL inválida"),
    ),
    FACEBOOK_URL: textoOpcional(
      z
        .string()
        .refine((v) => urlDeRed(v, RED_SOCIAL.FACEBOOK_URL.dominio) !== null, "URL inválida"),
    ),
    TIKTOK_URL: textoOpcional(
      z.string().refine((v) => urlDeRed(v, RED_SOCIAL.TIKTOK_URL.dominio) !== null, "URL inválida"),
    ),
  })
  .superRefine((entorno, ctx) => {
    if (entorno.FOTOS_ALMACEN === "r2") {
      for (const variable of [
        "R2_CUENTA_ID",
        "R2_BUCKET_FOTOS",
        "R2_ACCESS_KEY_ID",
        "R2_SECRET_ACCESS_KEY",
      ] as const) {
        if (entorno[variable] === undefined) {
          ctx.addIssue({
            code: "custom",
            path: [variable],
            message: "es obligatoria con FOTOS_ALMACEN=r2",
          });
        }
      }
    }
    // La API del ERP: https; http solo hacia localhost y fuera de producción. Sin usuario ni clave
    // en la URL (el token va en la cabecera).
    if (entorno.ERP_API_URL !== undefined && URL.canParse(entorno.ERP_API_URL)) {
      const erp = new URL(entorno.ERP_API_URL);
      const local = erp.hostname === "localhost" || erp.hostname === "127.0.0.1";
      const httpPermitido = erp.protocol === "http:" && local && entorno.NODE_ENV !== "production";
      if ((erp.protocol !== "https:" && !httpPermitido) || erp.username || erp.password) {
        ctx.addIssue({
          code: "custom",
          path: ["ERP_API_URL"],
          message: "debe usar https (http solo hacia localhost fuera de producción)",
        });
      }
    }
    // Zod puede llegar aquí con SITE_URL inválida; new URL() lanzaría un error con el valor.
    if (!URL.canParse(entorno.SITE_URL)) return;
    const url = new URL(entorno.SITE_URL);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (entorno.NODE_ENV === "production" && url.protocol !== "https:" && !local) {
      ctx.addIssue({
        code: "custom",
        path: ["SITE_URL"],
        message: "debe usar https en producción",
      });
    }
  });

export type Entorno = z.infer<typeof esquema>;

export function leerEntorno(fuente: Record<string, string | undefined>): Entorno {
  const resultado = esquema.safeParse(fuente);
  if (!resultado.success) {
    const variables = [...new Set(resultado.error.issues.map((i) => i.path.join(".")))];
    throw new Error(`Variables de entorno inválidas: ${variables.join(", ")}`);
  }
  return resultado.data;
}
