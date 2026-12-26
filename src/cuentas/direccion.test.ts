import { describe, expect, it } from "vitest";
import { esquemaDireccion } from "./direccion";

const valida = {
  destinatario: "Ana Pérez",
  linea: "Av. Arequipa 1234, dpto. 502",
  referencia: "Frente al parque",
  ubigeo: "150116",
  telefono: "987 654 321",
};

describe("esquemaDireccion", () => {
  it("acepta una dirección completa y normaliza el teléfono", () => {
    const r = esquemaDireccion.parse(valida);
    expect(r.telefono).toBe("+51987654321");
    expect(r.referencia).toBe("Frente al parque");
  });

  it("la referencia es opcional y un campo vacío queda en null", () => {
    expect(esquemaDireccion.parse({ ...valida, referencia: "" }).referencia).toBeNull();
    const { referencia: _omitida, ...sinReferencia } = valida;
    expect(esquemaDireccion.parse(sinReferencia).referencia).toBeNull();
  });

  it("los nombres salen del ubigeo, no de lo que mande el formulario", () => {
    const r = esquemaDireccion.parse({ ...valida, distrito: "Otro", departamento: "Cusco" });
    expect(r).toMatchObject({
      ubigeo: "150116",
      distrito: "Lince",
      provincia: "Lima",
      departamento: "Lima",
    });
  });

  it("sin distrito dice que lo elijan, aunque el campo ni siquiera llegue", () => {
    const { ubigeo: _omitido, ...sinDistrito } = valida;
    for (const entrada of [sinDistrito, { ...valida, ubigeo: "" }]) {
      const r = esquemaDireccion.safeParse(entrada);
      expect(r.error?.issues[0]).toMatchObject({ path: ["ubigeo"], message: "Elige el distrito." });
    }
  });

  it("rechaza un ubigeo que no existe", () => {
    expect(esquemaDireccion.safeParse({ ...valida, ubigeo: "159999" }).success).toBe(false);
  });

  it("exige destinatario, línea, distrito y teléfono", () => {
    for (const campo of ["destinatario", "linea", "ubigeo", "telefono"]) {
      expect(esquemaDireccion.safeParse({ ...valida, [campo]: "" }).success).toBe(false);
    }
  });

  it("rechaza un teléfono que no es celular peruano", () => {
    expect(esquemaDireccion.safeParse({ ...valida, telefono: "12345" }).success).toBe(false);
  });

  it("limita los largos y descarta campos desconocidos", () => {
    expect(esquemaDireccion.safeParse({ ...valida, linea: "x".repeat(201) }).success).toBe(false);
    const r = esquemaDireccion.parse({ ...valida, clienteId: "ajeno", predeterminada: "on" });
    expect(r).not.toHaveProperty("clienteId");
    expect(r.predeterminada).toBe(true);
  });
});
