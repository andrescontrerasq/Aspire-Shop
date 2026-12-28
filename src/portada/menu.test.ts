import { expect, it } from "vitest";
import type { Catalogo } from "@/catalogo/catalogo";
import { deportesDePortada, enlacesDelMenu } from "./menu";

const conDeportes = (...nombres: string[]): Catalogo => ({
  productos: [],
  deportes: nombres.map((nombre) => ({ nombre, slug: nombre.toLowerCase() })),
});
const CINCO = conDeportes("Boxeo", "Natacion", "Running", "Tenis", "Voley");

it("el menú muestra hasta cuatro deportes y siempre los enlaces fijos", () => {
  const rutas = (catalogo: Catalogo) => enlacesDelMenu(catalogo).map((e) => e.ruta);
  expect(rutas(CINCO)).toEqual([
    "/deportes/boxeo",
    "/deportes/natacion",
    "/deportes/running",
    "/deportes/tenis",
    "/mujer",
    "/hombre",
    "/ofertas",
  ]);
  expect(rutas(conDeportes())).toEqual(["/mujer", "/hombre", "/ofertas"]);
});

it("sin catálogo (la base no responde) deja los enlaces fijos", () => {
  expect(enlacesDelMenu(null).map((e) => e.ruta)).toEqual(["/mujer", "/hombre", "/ofertas"]);
});

it("la portada muestra todos los deportes y repite los fondos al acabarse", () => {
  const deportes = deportesDePortada(CINCO);
  expect(deportes.map((d) => d.nombre)).toEqual(["Boxeo", "Natacion", "Running", "Tenis", "Voley"]);
  expect(deportes[4]).toEqual({
    nombre: "Voley",
    ruta: "/deportes/voley",
    fondo: deportes[0]?.fondo,
  });
  expect(new Set(deportes.map((d) => d.fondo)).size).toBe(4);
});
