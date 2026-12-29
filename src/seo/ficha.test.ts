import { describe, expect, it } from "vitest";
import type { Foto, ProductoCatalogo, Sku } from "@/catalogo/tipos";
import { Dinero } from "@/dinero/dinero";
import { datosDeProducto, jsonParaScript, metadatosDeFicha } from "./ficha";

const SITIO = "https://tienda.example.pe";
const foto = (clave: string): Foto => ({ clave: `${clave}.jpg`, ancho: 2400, alto: 3000 });

const sku = (color: string, talla: string, cambios: Partial<Sku> = {}, f?: Foto): Sku => ({
  id: `id-${color}-${talla}`,
  codigo: `ZAP-${color}-${talla}`,
  talla: { nombre: talla, orden: 1 },
  color: { nombre: color, hex: "#000000", foto: f ?? null },
  precio: Dinero.desde("99.90"),
  precioAnterior: null,
  nivel: "disponible",
  ...cambios,
});

const producto = (cambios: Partial<ProductoCatalogo> = {}): ProductoCatalogo => ({
  codigo: "ZAP/01",
  nombre: "Zapatilla",
  descripcion: "Ligera.",
  marca: null,
  deportes: [],
  publico: "unisex",
  etiqueta: null,
  skus: [
    sku("Rojo", "40"),
    sku("Azul", "40", {}, foto("azul")),
    sku("Verde", "40", {}, foto("verde")),
  ],
  ...cambios,
});

const imagen = (p: ProductoCatalogo, color?: string) =>
  JSON.stringify(metadatosDeFicha(p, color ? { color } : {}).openGraph?.images);

describe("vista previa al compartir", () => {
  it("lleva la foto del color del enlace, reducida y con sus medidas", () => {
    expect(metadatosDeFicha(producto(), { color: "Verde" }).openGraph).toMatchObject({
      title: "Zapatilla",
      images: [
        { url: "/_next/image?url=%2Ffotos%2Fverde.jpg&w=1200&q=75", width: 1200, height: 1500 },
      ],
    });
  });

  it("sin foto de ese color usa la primera del producto; sin ninguna, el logo", () => {
    expect(imagen(producto(), "Rojo")).toContain("azul.jpg");
    expect(imagen(producto(), "Inventado")).toContain("azul.jpg");
    expect(imagen(producto({ skus: [sku("Rojo", "40")] }))).toBe('["/opengraph-image"]');
  });
});

describe("datos de producto para buscadores", () => {
  it("declara cada variante con su precio, disponibilidad y enlace", () => {
    const datos = datosDeProducto(
      SITIO,
      producto({
        marca: "Marca",
        skus: [sku("Azul", "40", { nivel: "agotado" }, foto("azul")), sku("Rojo", "41")],
      }),
    );
    expect(datos).toMatchObject({
      "@type": "ProductGroup",
      productGroupID: "ZAP/01",
      brand: { name: "Marca" },
      url: `${SITIO}/producto/ZAP%2F01`,
    });
    expect(datos?.hasVariant[0]).toMatchObject({
      sku: "ZAP-Azul-40",
      image: `${SITIO}/fotos/azul.jpg`,
      offers: {
        price: "99.90",
        priceCurrency: "PEN",
        availability: "https://schema.org/OutOfStock",
        url: `${SITIO}/producto/ZAP%2F01?color=Azul&talla=40`,
      },
    });
    expect(datos?.hasVariant[1]).not.toHaveProperty("image");
  });

  it("omite las variantes sin precio, y no declara nada si ninguna lo tiene", () => {
    const sinPrecio = sku("Rojo", "41", { precio: null });
    expect(
      datosDeProducto(SITIO, producto({ skus: [sku("Azul", "40"), sinPrecio] }))?.hasVariant,
    ).toHaveLength(1);
    expect(datosDeProducto(SITIO, producto({ skus: [sinPrecio] }))).toBeNull();
  });

  it("un texto del catálogo no puede cerrar la etiqueta", () => {
    const texto = jsonParaScript({ name: "</script><script>alert(1)</script>" });
    expect(texto).not.toContain("<");
    expect(JSON.parse(texto)).toEqual({ name: "</script><script>alert(1)</script>" });
  });
});
