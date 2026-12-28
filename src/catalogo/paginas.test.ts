import { describe, expect, it } from "vitest";
import { hrefListadoEn } from "./listado";
import { leerPagina, paginar } from "./paginas";

const lista = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

describe("paginar", () => {
  it("parte de 24 en 24 y la última trae el resto", () => {
    expect(paginar(lista(50), 1)).toEqual({ visibles: lista(24), pagina: 1, paginas: 3 });
    expect(paginar(lista(50), 3)).toEqual({ visibles: [49, 50], pagina: 3, paginas: 3 });
    expect(paginar(lista(24), 1).paginas).toBe(1);
  });
  it("una página que no existe muestra la última; sin productos hay una página vacía", () => {
    expect(paginar(lista(50), 99).pagina).toBe(3);
    expect(paginar([], 5)).toEqual({ visibles: [], pagina: 1, paginas: 1 });
  });
});

describe("leerPagina", () => {
  it.each(["0", "-1", "2.5", "abc", "", "12345", ["2", "3"], undefined])(
    "%j no es una página: muestra la primera",
    (pagina) => expect(leerPagina({ pagina })).toBe(1),
  );
  it("lee un número entero", () => expect(leerPagina({ pagina: "12" })).toBe(12));
});

it("la página va en la URL con los filtros; la primera no se escribe", () => {
  expect(hrefListadoEn("/mujer", { talla: "40" }, 2)).toBe("/mujer?talla=40&pagina=2");
  expect(hrefListadoEn("/mujer", { talla: "40" }, 1)).toBe("/mujer?talla=40");
});
