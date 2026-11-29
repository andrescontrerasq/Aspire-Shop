import { describe, expect, it } from "vitest";
import { PRODUCTOS_CATALOGO } from "@/catalogo/ejemplo";
import type { ProductoCatalogo } from "@/catalogo/tipos";
import { buscarProductos } from "./buscar";

const nombres = (consulta: string, productos: readonly ProductoCatalogo[] = PRODUCTOS_CATALOGO) =>
  buscarProductos(consulta, productos).map((p) => p.nombre);

describe("buscarProductos (catálogo de ejemplo)", () => {
  it("encuentra por el inicio de una palabra del nombre", () => {
    expect(nombres("zapa")).toEqual(["Zapatilla de running"]);
    expect(nombres("zapatilla")).toEqual(["Zapatilla de running"]);
  });

  it("no distingue mayúsculas, tildes ni plural", () => {
    expect(nombres("ZAPATILLÁS")).toEqual(["Zapatilla de running"]);
    expect(nombres("fútbol")).toEqual(["Pelota de fútbol"]);
    expect(nombres("futbol")).toEqual(["Pelota de fútbol"]);
    expect(nombres("pelotas")).toEqual(["Pelota de fútbol"]);
  });

  it("todas las palabras deben coincidir (Y)", () => {
    expect(nombres("zapatilla running")).toEqual(["Zapatilla de running"]);
    expect(nombres("zapatilla pelota")).toEqual([]);
  });

  it("usa sinónimos del uso común", () => {
    expect(nombres("tenis")).toEqual(["Zapatilla de running"]);
    expect(nombres("camiseta")).toEqual(["Polo dry fit"]);
    expect(nombres("balón")).toEqual(["Pelota de fútbol"]);
  });

  it("busca también por color, deporte, marca y código", () => {
    expect(nombres("gris")).toEqual(["Polo dry fit", "Short de entrenamiento"]);
    expect(nombres("training")).toEqual(["Polo dry fit"]);
    expect(nombres("marca de ejemplo")).toHaveLength(PRODUCTOS_CATALOGO.length);
    expect(nombres("EJ-PEL-004")).toEqual(["Pelota de fútbol"]);
    expect(nombres("ej pel")).toEqual(["Pelota de fútbol"]);
  });

  it("sin coincidencias devuelve una lista vacía", () => {
    expect(nombres("xyz")).toEqual([]);
  });

  it("no usa la consulta como expresión regular ni toca el prototipo", () => {
    for (const consulta of [".*", "(", "\\", "__proto__", "constructor", "toString"]) {
      expect(nombres(consulta)).toEqual([]);
    }
  });

  it("una consulta larguísima de palabras no se cuelga ni rompe", () => {
    expect(() => nombres(Array.from({ length: 200 }, () => "polo").join(" "))).not.toThrow();
  });

  it("una consulta vacía no devuelve nada", () => {
    expect(nombres("")).toEqual([]);
    expect(nombres("   !!! ")).toEqual([]);
  });
});

describe("orden por relevancia", () => {
  const base = PRODUCTOS_CATALOGO[0]!;
  const producto = (nombre: string, descripcion: string, marca = "m"): ProductoCatalogo => ({
    ...base,
    codigo: nombre,
    nombre,
    descripcion,
    marca,
  });

  it("una coincidencia en el nombre gana a una en la descripción, sin importar el orden", () => {
    const enDescripcion = producto("Short", "para correr con polo");
    const enNombre = producto("Polo azul", "x");
    expect(nombres("polo", [enDescripcion, enNombre])).toEqual(["Polo azul", "Short"]);
    expect(nombres("polo", [enNombre, enDescripcion])).toEqual(["Polo azul", "Short"]);
  });

  it("el nombre gana a la marca", () => {
    const porMarca = producto("Pelota", "x", "Rojo");
    const porNombre = producto("Rojo intenso", "x");
    expect(nombres("rojo", [porMarca, porNombre])).toEqual(["Rojo intenso", "Pelota"]);
  });

  it("con el mismo puntaje respeta el orden del catálogo", () => {
    const a = producto("Gorra azul", "x");
    const b = producto("Medias azul", "x");
    expect(nombres("azul", [a, b])).toEqual(["Gorra azul", "Medias azul"]);
    expect(nombres("azul", [b, a])).toEqual(["Medias azul", "Gorra azul"]);
  });

  it("no modifica la lista que recibe", () => {
    const lista = [producto("Short", "polo"), producto("Polo", "x")];
    const copia = [...lista];
    buscarProductos("polo", lista);
    expect(lista).toEqual(copia);
  });
});
