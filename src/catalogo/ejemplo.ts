import type { DeporteId, NivelDisponibilidad, ProductoCatalogo, Sku } from "./tipos";

// DATOS DE EJEMPLO. No vienen del ERP ni son el catálogo real: en la W2 se reemplazan por la copia
// local que llega por eventos. Sin precios (los pone el ERP) ni marcas reales.

export const NOMBRES_DEPORTE: Record<DeporteId, string> = {
  running: "Running",
  futbol: "Fútbol",
  training: "Training",
  voley: "Vóley",
};

const COLORES = {
  negro: { nombre: "Negro", hex: "#16171d" },
  blanco: { nombre: "Blanco", hex: "#f4f4f4" },
  azul: { nombre: "Azul", hex: "#2d4fd6" },
  rojo: { nombre: "Rojo", hex: "#d6372d" },
  gris: { nombre: "Gris", hex: "#8c8f98" },
  verde: { nombre: "Verde", hex: "#2f9e62" },
} as const;

type Fila = readonly [talla: string, orden: number, nivel: NivelDisponibilidad];

function skus(prefijo: string, color: keyof typeof COLORES, filas: readonly Fila[]): Sku[] {
  return filas.map(([talla, orden, nivel]) => ({
    codigo: `${prefijo}-${COLORES[color].nombre.toUpperCase()}-${talla}`,
    talla: { nombre: talla, orden },
    color: COLORES[color],
    precio: null,
    nivel,
  }));
}

const NOMBRES_CALZADO = ["38", "39", "40", "41", "42", "43"];
const NOMBRES_ROPA = ["S", "M", "L", "XL"];

/** Todas las tallas; `niveles` da el nivel de las primeras y el resto queda disponible. */
function tallas(nombres: readonly string[], niveles: readonly NivelDisponibilidad[]): Fila[] {
  return nombres.map((nombre, i) => [nombre, i + 1, niveles[i] ?? "disponible"]);
}

const calzado = (niveles: readonly NivelDisponibilidad[] = []) => tallas(NOMBRES_CALZADO, niveles);
const ropa = (niveles: readonly NivelDisponibilidad[] = []) => tallas(NOMBRES_ROPA, niveles);

export const PRODUCTOS_CATALOGO: readonly ProductoCatalogo[] = [
  {
    codigo: "EJ-ZAP-001",
    nombre: "Zapatilla de running",
    descripcion:
      "Zapatilla ligera para asfalto, con amortiguación suave y suela de buen agarre. Producto de ejemplo: la descripción real llega del ERP.",
    marca: "Marca de ejemplo",
    deporte: "running",
    etiqueta: "nuevo",
    skus: [
      ...skus(
        "EJ-ZAP-001",
        "negro",
        calzado(["agotado", "ultimas", "disponible", "disponible", "ultimas", "agotado"]),
      ),
      ...skus("EJ-ZAP-001", "azul", calzado()),
      ...skus("EJ-ZAP-001", "rojo", calzado(["ultimas", "agotado", "agotado"])),
      ...skus("EJ-ZAP-001", "blanco", calzado()),
    ],
  },
  {
    codigo: "EJ-POL-002",
    nombre: "Polo dry fit",
    descripcion:
      "Polo de secado rápido para entrenar. Producto de ejemplo: la descripción real llega del ERP.",
    marca: "Marca de ejemplo",
    deporte: "training",
    etiqueta: null,
    skus: [
      ...skus("EJ-POL-002", "negro", ropa()),
      ...skus("EJ-POL-002", "gris", ropa(["disponible", "agotado", "disponible"])),
      ...skus("EJ-POL-002", "azul", ropa()),
      ...skus("EJ-POL-002", "rojo", ropa()),
      ...skus("EJ-POL-002", "verde", ropa()),
      ...skus("EJ-POL-002", "blanco", ropa()),
    ],
  },
  {
    codigo: "EJ-SHO-003",
    nombre: "Short de entrenamiento",
    descripcion:
      "Short liviano con cintura elástica. Producto de ejemplo: la descripción real llega del ERP.",
    marca: "Marca de ejemplo",
    deporte: "running",
    etiqueta: "oferta",
    skus: [
      ...skus("EJ-SHO-003", "negro", ropa()),
      ...skus("EJ-SHO-003", "azul", ropa(["ultimas", "ultimas"])),
      ...skus("EJ-SHO-003", "gris", ropa()),
    ],
  },
  {
    codigo: "EJ-PEL-004",
    nombre: "Pelota de fútbol",
    descripcion:
      "Pelota cosida a máquina para césped y losa. Producto de ejemplo: la descripción real llega del ERP.",
    marca: "Marca de ejemplo",
    deporte: "futbol",
    etiqueta: null,
    skus: [
      ...skus("EJ-PEL-004", "blanco", tallas(["4", "5"], [])),
      ...skus("EJ-PEL-004", "verde", [["5", 2, "disponible"]]),
    ],
  },
];

/** Búsqueda por código exacto. Un recorrido de la lista: un código raro nunca toca el prototipo. */
export function buscarProducto(codigo: string): ProductoCatalogo | undefined {
  return PRODUCTOS_CATALOGO.find((producto) => producto.codigo === codigo);
}

/** Búsqueda de un SKU por código en todo el catálogo, con su producto. */
export function buscarSku(codigo: string): { producto: ProductoCatalogo; sku: Sku } | undefined {
  for (const producto of PRODUCTOS_CATALOGO) {
    const sku = producto.skus.find((candidato) => candidato.codigo === codigo);
    if (sku) return { producto, sku };
  }
  return undefined;
}
