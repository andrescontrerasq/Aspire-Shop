import { expect, it } from "vitest";
import { Dinero } from "@/dinero/dinero";
import { aTarjeta } from "./tarjeta";
import type { Foto, ProductoCatalogo, Sku } from "./tipos";

const FOTO: Foto = { clave: "foto.jpg", ancho: 64, alto: 48 };

const sku = (codigo: string, color: string, cambios: Partial<Sku> = {}): Sku => ({
  id: codigo,
  codigo,
  talla: { nombre: "M", orden: 1 },
  color: { nombre: color, hex: "#000000" },
  precio: null,
  precioAnterior: null,
  nivel: "disponible",
  ...cambios,
});
const producto = (
  skus: readonly Sku[],
  cambios: Partial<ProductoCatalogo> = {},
): ProductoCatalogo => ({
  codigo: "P1",
  nombre: "Polo",
  descripcion: "",
  marca: null,
  deportes: [{ slug: "running", nombre: "Running" }],
  publico: "unisex",
  etiqueta: null,
  skus,
  ...cambios,
});

it("el precio anterior es el del SKU que da el «desde», nunca el de otro", () => {
  const caro = sku("A", "Negro", {
    precio: Dinero.desde("120.00"),
    precioAnterior: Dinero.desde("150.00"),
  });
  const barato = sku("B", "Negro", { precio: Dinero.desde("90.00") });
  const sinOferta = aTarjeta(producto([caro, barato]));
  expect(sinOferta.precio?.formatearSoles()).toBe(Dinero.desde("90.00").formatearSoles());
  expect(sinOferta.precioAnterior).toBeNull();

  const conOferta = aTarjeta(
    producto([caro, { ...barato, precioAnterior: Dinero.desde("99.90") }]),
  );
  expect(conOferta.precioAnterior?.esIgual(Dinero.desde("99.90"))).toBe(true);
});

it("sin precio del ERP no inventa ninguno", () => {
  expect(aTarjeta(producto([sku("A", "Negro")]))).toMatchObject({
    precio: null,
    precioAnterior: null,
  });
});

it("usa la foto del primer color que la tenga", () => {
  const conFoto = sku("B", "Azul", { color: { nombre: "Azul", hex: "#0000ff", foto: FOTO } });
  expect(aTarjeta(producto([sku("A", "Negro"), conFoto])).foto).toEqual(FOTO);
  expect(aTarjeta(producto([sku("A", "Negro")])).foto).toBeNull();
});

it("el detalle dice el deporte y los colores; sin deporte, solo los colores", () => {
  const dos = [sku("A", "Negro"), sku("B", "Azul")];
  const { detalle } = aTarjeta(producto(dos, { deportes: [] }));
  expect(detalle).toMatch(/^2 /);
  expect(aTarjeta(producto(dos)).detalle).toBe(`Running · ${detalle}`);
});
