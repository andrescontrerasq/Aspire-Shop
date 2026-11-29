// La clave del límite es la IP del visitante. `x-forwarded-for` lo escribe el cliente y cada proxy
// agrega la IP que ve al final: solo el último valor (el que puso nuestro propio proxy) es de
// confianza. Con un CDN delante hay más saltos de confianza: se toma el N-ésimo desde la derecha.
// Quien falsifique la cabecera solo cambia lo que está más a la izquierda; el tope global cubre el resto.

export const IP_DESCONOCIDA = "desconocido";

const OCTETO = "(25[0-5]|2[0-4]\\d|1?\\d?\\d)";
const IPV4 = new RegExp(`^${OCTETO}(\\.${OCTETO}){3}$`);
const IPV6 = /^[0-9a-f:.]{2,45}$/i;

function esIp(valor: string): boolean {
  return IPV4.test(valor) || (IPV6.test(valor) && valor.split(":").length >= 3);
}

export function ipDelVisitante(xForwardedFor: string | null, saltosDeConfianza = 1): string {
  if (!xForwardedFor) return IP_DESCONOCIDA;
  const partes = xForwardedFor.split(",").map((parte) => parte.trim());
  const candidata = partes[partes.length - saltosDeConfianza];
  return candidata && esIp(candidata) ? candidata.toLowerCase() : IP_DESCONOCIDA;
}
