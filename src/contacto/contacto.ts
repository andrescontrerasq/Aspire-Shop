// Datos de contacto público de la tienda (WhatsApp y redes). Salen del entorno: no se inventan.
// Lo que no esté definido no se muestra y los botones vuelven a ser marcadores sin enlace.

export const RED_SOCIAL = {
  INSTAGRAM_URL: { nombre: "Instagram", dominio: "instagram.com" },
  FACEBOOK_URL: { nombre: "Facebook", dominio: "facebook.com" },
  TIKTOK_URL: { nombre: "TikTok", dominio: "tiktok.com" },
} as const;

export type ClaveRed = keyof typeof RED_SOCIAL;

export type Fuente = Partial<Record<"WHATSAPP_NUMERO" | ClaveRed, string | undefined>>;

export type Contacto = {
  /** Número en formato internacional sin «+» (51999888777), o null si no está definido. */
  whatsapp: string | null;
  redes: { nombre: string; url: string }[];
};

/** Celular peruano: 9 dígitos que empiezan en 9, con o sin el prefijo 51. */
export function normalizarCelular(valor: string): string | null {
  const digitos = valor.replace(/[\s\-+()]/g, "");
  if (/^9\d{8}$/.test(digitos)) return `51${digitos}`;
  if (/^519\d{8}$/.test(digitos)) return digitos;
  return null;
}

/** Solo https y solo el dominio de la red (o un subdominio): nunca un enlace arbitrario. */
export function urlDeRed(valor: string, dominio: string): string | null {
  if (!URL.canParse(valor)) return null;
  const url = new URL(valor);
  if (url.protocol !== "https:") return null;
  const host = url.hostname.toLowerCase();
  if (host !== dominio && !host.endsWith(`.${dominio}`)) return null;
  return url.toString();
}

export function contactoDeLaTienda(fuente: Fuente): Contacto {
  const crudo = fuente.WHATSAPP_NUMERO?.trim();
  const redes: Contacto["redes"] = [];
  for (const clave of Object.keys(RED_SOCIAL) as ClaveRed[]) {
    const valor = fuente[clave]?.trim();
    const url = valor ? urlDeRed(valor, RED_SOCIAL[clave].dominio) : null;
    if (url) redes.push({ nombre: RED_SOCIAL[clave].nombre, url });
  }
  return { whatsapp: crudo ? normalizarCelular(crudo) : null, redes };
}

/** Enlace de WhatsApp con un mensaje ya escrito (el texto se codifica). */
export function enlaceWhatsApp(numero: string, mensaje: string): string {
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
}
