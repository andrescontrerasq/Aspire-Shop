import type { ProductoCatalogo } from "@/catalogo/tipos";
import { alternativas, normalizarTexto, palabrasDe } from "./normalizar";

// Búsqueda en memoria sobre el catálogo que ya se leyó de la copia local. Si el catálogo crece,
// pasa a una consulta de texto completo en español en la base; la firma no cambia.

// Cuánto vale encontrar la palabra en cada campo: el nombre manda.
const PESO = { nombre: 4, codigo: 3, marca: 2, deporte: 2, color: 2, descripcion: 1 } as const;

type Campos = readonly (readonly [peso: number, palabras: readonly string[]])[];

// El catálogo vive en memoria (ADR 0009): las palabras de cada producto se preparan una sola vez y se
// sueltan junto con la copia.
const preparados = new WeakMap<ProductoCatalogo, Campos>();

function camposDe(producto: ProductoCatalogo): Campos {
  const previo = preparados.get(producto);
  if (previo) return previo;
  const colores = producto.skus.flatMap((sku) => normalizarTexto(sku.color.nombre).split(" "));
  const campos: Campos = [
    [PESO.nombre, normalizarTexto(producto.nombre).split(" ")],
    [PESO.codigo, normalizarTexto(producto.codigo).split(" ")],
    [PESO.marca, normalizarTexto(producto.marca ?? "").split(" ")],
    [PESO.deporte, producto.deportes.flatMap((d) => normalizarTexto(d.nombre).split(" "))],
    [PESO.color, [...new Set(colores)]],
    [PESO.descripcion, normalizarTexto(producto.descripcion).split(" ")],
  ];
  preparados.set(producto, campos);
  return campos;
}

/** El mejor peso con el que alguna alternativa de la palabra abre una palabra del producto. */
function mejorPeso(campos: Campos, opciones: readonly string[]): number {
  let mejor = 0;
  for (const [peso, palabras] of campos) {
    if (peso <= mejor) continue;
    if (palabras.some((p) => opciones.some((opcion) => p.startsWith(opcion)))) mejor = peso;
  }
  return mejor;
}

/**
 * Cada palabra de la consulta debe abrir alguna palabra del producto (Y). Se ordena por
 * relevancia; con el mismo puntaje queda el orden del catálogo.
 */
export function buscarProductos(
  consulta: string,
  productos: readonly ProductoCatalogo[],
): ProductoCatalogo[] {
  const palabras = palabrasDe(consulta).map(alternativas);
  if (palabras.length === 0) return [];

  const puntuados: { producto: ProductoCatalogo; puntaje: number; posicion: number }[] = [];
  productos.forEach((producto, posicion) => {
    const campos = camposDe(producto);
    let puntaje = 0;
    for (const opciones of palabras) {
      const peso = mejorPeso(campos, opciones);
      if (peso === 0) return;
      puntaje += peso;
    }
    puntuados.push({ producto, puntaje, posicion });
  });
  puntuados.sort((a, b) => b.puntaje - a.puntaje || a.posicion - b.posicion);
  return puntuados.map((p) => p.producto);
}
