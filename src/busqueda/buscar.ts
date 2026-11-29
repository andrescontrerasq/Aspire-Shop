import { NOMBRES_DEPORTE, PRODUCTOS_CATALOGO } from "@/catalogo/ejemplo";
import type { ProductoCatalogo } from "@/catalogo/tipos";
import { alternativas, normalizarTexto, palabrasDe } from "./normalizar";

// Búsqueda sobre el catálogo de ejemplo. En la W2 pasa a una consulta sobre la copia local en la
// base (texto completo en español); la firma de `buscarProductos` no cambia.

// Cuánto vale encontrar la palabra en cada campo: el nombre manda.
const PESO = { nombre: 4, codigo: 3, marca: 2, deporte: 2, color: 2, descripcion: 1 } as const;

type Campos = readonly (readonly [peso: number, palabras: readonly string[]])[];

function camposDe(producto: ProductoCatalogo): Campos {
  const colores = producto.skus.flatMap((sku) => normalizarTexto(sku.color.nombre).split(" "));
  return [
    [PESO.nombre, normalizarTexto(producto.nombre).split(" ")],
    [PESO.codigo, normalizarTexto(producto.codigo).split(" ")],
    [PESO.marca, normalizarTexto(producto.marca).split(" ")],
    [PESO.deporte, normalizarTexto(NOMBRES_DEPORTE[producto.deporte]).split(" ")],
    [PESO.color, colores],
    [PESO.descripcion, normalizarTexto(producto.descripcion).split(" ")],
  ];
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
  productos: readonly ProductoCatalogo[] = PRODUCTOS_CATALOGO,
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
