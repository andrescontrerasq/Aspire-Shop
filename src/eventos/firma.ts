import { createHmac, timingSafeEqual } from "node:crypto";

// Firma de los eventos del ERP (spec 4.3): `Aspire-Firma: t=<segundos unix>,v1=<hex>`, donde
// v1 = HMAC-SHA256(secreto, t + "." + cuerpo crudo). Nunca se registran ni el secreto ni la firma.

export const TOLERANCIA_SEGUNDOS = 300;

export type ResultadoFirma =
  { ok: true } | { ok: false; motivo: "ausente" | "formato" | "vencida" | "no_coincide" };

function calcular(secreto: string, t: number, cuerpo: string): Buffer {
  return createHmac("sha256", secreto).update(`${t}.${cuerpo}`).digest();
}

/** Genera la cabecera como lo hace el ERP. Sirve para las pruebas y para simular al ERP en local. */
export function firmar(opciones: { secreto: string; cuerpo: string; t: number }): string {
  const { secreto, cuerpo, t } = opciones;
  return `t=${t},v1=${calcular(secreto, t, cuerpo).toString("hex")}`;
}

export function verificarFirma(opciones: {
  cabecera: string | null;
  cuerpo: string;
  secretos: readonly string[];
  ahora: Date;
}): ResultadoFirma {
  const { cabecera, cuerpo, secretos, ahora } = opciones;
  if (!cabecera) return { ok: false, motivo: "ausente" };

  const t = /(?:^|,)t=(\d{1,12})(?:,|$)/.exec(cabecera)?.[1];
  const v1 = /(?:^|,)v1=([0-9a-f]+)(?:,|$)/.exec(cabecera)?.[1];
  if (t === undefined || v1 === undefined || v1.length % 2 !== 0) {
    return { ok: false, motivo: "formato" };
  }

  const segundos = Number(t);
  const recibida = Buffer.from(v1, "hex");
  // Se prueban todos los secretos (sin cortar al primero) para no filtrar cuál coincidió.
  let coincide = false;
  for (const secreto of secretos) {
    const esperada = calcular(secreto, segundos, cuerpo);
    if (esperada.length === recibida.length && timingSafeEqual(esperada, recibida)) {
      coincide = true;
    }
  }
  if (!coincide) return { ok: false, motivo: "no_coincide" };

  // La hora se mira después de la firma: así un t falso no revela nada sin conocer el secreto.
  if (Math.abs(ahora.getTime() / 1000 - segundos) > TOLERANCIA_SEGUNDOS) {
    return { ok: false, motivo: "vencida" };
  }
  return { ok: true };
}
