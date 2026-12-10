import { describe, expect, it } from "vitest";
import { esquemaDireccion } from "./direccion";

const valida = {
  destinatario: "Ana Pérez",
  linea: "Av. Arequipa 1234, dpto. 502",
  referencia: "Frente al parque",
  distrito: "Lince",
  provincia: "Lima",
  departamento: "Lima",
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

  it("exige destinatario, línea, distrito, provincia, departamento y teléfono", () => {
    for (const campo of [
      "destinatario",
      "linea",
      "distrito",
      "provincia",
      "departamento",
      "telefono",
    ]) {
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
