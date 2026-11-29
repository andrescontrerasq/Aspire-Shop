// La consulta de búsqueda es entrada externa (regla 6): se limpia y se acota antes de usarla.
// Nunca se convierte en una expresión regular: es solo texto que se compara.

export const MAX_CARACTERES = 80;
export const MAX_PALABRAS = 6;
const MAX_LARGO_PALABRA = 40;
// Antes de limpiar nada se descarta lo evidentemente enorme, para no trabajar de más.
const MAX_CRUDO = 1000;

/** Minúsculas, sin tildes (la ñ también), solo letras y números separados por un espacio. */
export function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function palabrasDe(texto: string): string[] {
  return normalizarTexto(texto)
    .split(" ")
    .filter(Boolean)
    .slice(0, MAX_PALABRAS)
    .map((palabra) => palabra.slice(0, MAX_LARGO_PALABRA));
}

// Palabras del uso común que el catálogo no escribe igual. Lista corta y editable: el contenido
// real lo decide el negocio. Un Map, para que una palabra como «constructor» no toque el prototipo.
const SINONIMOS = new Map<string, readonly string[]>([
  ["tenis", ["zapatilla"]],
  ["zapas", ["zapatilla"]],
  ["camiseta", ["polo"]],
  ["balon", ["pelota"]],
  ["pantaloneta", ["short"]],
]);

/** La palabra, su singular y sus sinónimos: basta que el producto tenga una de ellas. */
export function alternativas(palabra: string): string[] {
  const singular = palabra.length > 3 && palabra.endsWith("s") ? palabra.slice(0, -1) : palabra;
  const resultado = new Set<string>([palabra, singular]);
  for (const clave of [palabra, singular]) {
    for (const sinonimo of SINONIMOS.get(clave) ?? []) resultado.add(sinonimo);
  }
  return [...resultado];
}

export type Consulta =
  { estado: "vacia" } | { estado: "larga" } | { estado: "ok"; texto: string; palabras: string[] };

export function leerConsulta(entrada: unknown): Consulta {
  if (typeof entrada !== "string") return { estado: "vacia" };
  if (entrada.length > MAX_CRUDO) return { estado: "larga" };
  const texto = entrada
    .replace(/[\p{Cc}\p{Cf}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  if (texto.length > MAX_CARACTERES) return { estado: "larga" };
  const palabras = palabrasDe(texto);
  if (palabras.length === 0) return { estado: "vacia" };
  return { estado: "ok", texto, palabras };
}
