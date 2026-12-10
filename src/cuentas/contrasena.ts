// Política de contraseña (ADR 0007): largo y lista de contraseñas comunes, sin reglas de composición
// (mayúscula + símbolo), que empujan a claves previsibles. Solo se aplica al crear o cambiar la
// contraseña; al ingresar basta con que haya una.

export const LARGO_MINIMO = 10;
export const LARGO_MAXIMO = 128;

// Muestra pequeña de las más usadas; la comparación ignora mayúsculas, espacios y signos.
const COMUNES = new Set([
  "1234567890",
  "12345678910",
  "0123456789",
  "123456789012",
  "1q2w3e4r5t",
  "qwertyuiop",
  "qwertyuiopasdf",
  "asdfghjkl",
  "asdfghjklñ",
  "password",
  "password1",
  "password123",
  "contrasena",
  "contrasena1",
  "contrasena123",
  "contrasena1234",
  "iloveyou123",
  "peru123456",
  "lima123456",
  "peru2026",
  "admin12345",
  "bienvenido",
  "bienvenido123",
  "tequiero123",
]);

function simplificar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}

export function errorDeContrasena(
  contrasena: string,
  contexto: { correo: string; nombre: string },
): string | null {
  if (contrasena.length < LARGO_MINIMO) {
    return `Usa al menos ${LARGO_MINIMO} caracteres.`;
  }
  if (contrasena.length > LARGO_MAXIMO) {
    return `Usa como máximo ${LARGO_MAXIMO} caracteres.`;
  }
  const simple = simplificar(contrasena);
  if (new Set(simple).size <= 1) return "Esa contraseña es demasiado simple.";
  if (COMUNES.has(simple)) return "Esa contraseña es muy común. Elige otra.";
  const parteLocal = contexto.correo.split("@")[0] ?? "";
  const propios = [contexto.correo, parteLocal, contexto.nombre].map(simplificar).filter(Boolean);
  if (propios.includes(simple)) return "La contraseña no puede ser tu correo ni tu nombre.";
  return null;
}
