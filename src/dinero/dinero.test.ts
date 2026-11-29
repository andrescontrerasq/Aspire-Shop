import { describe, expect, it } from "vitest";
import { Dinero, esquemaImporte } from "./dinero";

describe("Dinero", () => {
  it("se crea desde texto y vuelve a texto con dos decimales", () => {
    expect(Dinero.desde("129.9").aTexto()).toBe("129.90");
    expect(Dinero.desde("15").aTexto()).toBe("15.00");
    expect(Dinero.desde("0.05").aTexto()).toBe("0.05");
  });

  it("suma sin errores de punto flotante", () => {
    // En float: 0.1 + 0.2 = 0.30000000000000004
    expect(Dinero.desde("0.10").sumar(Dinero.desde("0.20")).aTexto()).toBe("0.30");
  });

  it("resta y permite resultados negativos (descuentos)", () => {
    expect(Dinero.desde("50.00").restar(Dinero.desde("79.90")).aTexto()).toBe("-29.90");
  });

  it("multiplica por una cantidad entera (líneas del carrito)", () => {
    expect(Dinero.desde("19.99").multiplicar(3).aTexto()).toBe("59.97");
  });

  it("rechaza cantidades no enteras o negativas", () => {
    expect(() => Dinero.desde("10.00").multiplicar(1.5)).toThrow();
    expect(() => Dinero.desde("10.00").multiplicar(-1)).toThrow();
  });

  it("suma una lista; la lista vacía es cero", () => {
    const total = Dinero.sumarTodos([Dinero.desde("10.10"), Dinero.desde("20.20")]);
    expect(total.aTexto()).toBe("30.30");
    expect(Dinero.sumarTodos([]).aTexto()).toBe("0.00");
  });

  it("compara importes", () => {
    const a = Dinero.desde("10.00");
    expect(a.esIgual(Dinero.desde("10"))).toBe(true);
    expect(a.esMayorQue(Dinero.desde("9.99"))).toBe(true);
    expect(Dinero.desde("0").esCero()).toBe(true);
  });

  it.each(["", "abc", "1,50", "10.999", "1e3", " 10", "NaN", "Infinity", "--1"])(
    "rechaza el texto inválido %j",
    (texto) => {
      expect(() => Dinero.desde(texto)).toThrow();
    },
  );

  it("formatea en soles para Perú", () => {
    expect(Dinero.desde("1299.9").formatearSoles()).toBe("S/ 1,299.90");
    expect(Dinero.desde("0").formatearSoles()).toBe("S/ 0.00");
    expect(Dinero.desde("-5.5").formatearSoles()).toBe("-S/ 5.50");
  });

  it("es inmutable", () => {
    const precio = Dinero.desde("10.00");
    precio.sumar(Dinero.desde("5.00"));
    expect(precio.aTexto()).toBe("10.00");
  });
});

describe("esquemaImporte", () => {
  it("acepta importes como texto y los convierte en Dinero", () => {
    const resultado = esquemaImporte.parse("349.90");
    expect(resultado.aTexto()).toBe("349.90");
  });

  it("rechaza números (el contrato manda los importes como texto)", () => {
    expect(esquemaImporte.safeParse(349.9).success).toBe(false);
  });

  it("rechaza texto inválido", () => {
    expect(esquemaImporte.safeParse("349.999").success).toBe(false);
  });
});
