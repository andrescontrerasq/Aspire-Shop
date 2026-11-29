import { describe, expect, it } from "vitest";
import { esquemaReclamo } from "./esquema";

// Lo que llega de un formulario HTML: todo texto; la casilla marcada llega como "on".
const valido = {
  tipoDocumento: "dni",
  numeroDocumento: "45678912",
  nombre: "  Ana Pérez Rojas ",
  domicilio: "Jr. Ejemplo 456, Miraflores, Lima",
  telefono: "987654321",
  correo: "ana@ejemplo.pe",
  tipoBien: "producto",
  descripcionBien: "Zapatilla de running, talla 40",
  montoReclamado: "199.90",
  tipo: "reclamo",
  detalle: "La suela se despegó a la segunda semana de uso.",
  pedidoConsumidor: "Solicito el cambio por un par nuevo.",
  consentimiento: "on",
};

const analizar = (cambios: Record<string, unknown> = {}) =>
  esquemaReclamo.safeParse({ ...valido, ...cambios });

const rutasInvalidas = (cambios: Record<string, unknown>) => {
  const r = analizar(cambios);
  return r.success ? [] : r.error.issues.map((i) => i.path.join("."));
};

describe("esquemaReclamo", () => {
  it("acepta un reclamo completo y limpia los espacios", () => {
    const r = analizar();
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.nombre).toBe("Ana Pérez Rojas");
      expect(r.data.montoReclamado?.aTexto()).toBe("199.90");
      expect(r.data.esMenor).toBe(false);
    }
  });

  it("el teléfono, el monto y el número de pedido son opcionales", () => {
    const r = analizar({ telefono: "", montoReclamado: "", numeroPedido: "" });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.telefono).toBeNull();
      expect(r.data.montoReclamado).toBeNull();
      expect(r.data.numeroPedido).toBeNull();
    }
  });

  it("exige el consentimiento explícito (Ley 29733)", () => {
    expect(rutasInvalidas({ consentimiento: undefined })).toContain("consentimiento");
    expect(rutasInvalidas({ consentimiento: "" })).toContain("consentimiento");
    expect(rutasInvalidas({ consentimiento: "false" })).toContain("consentimiento");
  });

  it("valida el número de documento según el tipo", () => {
    expect(rutasInvalidas({ numeroDocumento: "1234567" })).toContain("numeroDocumento");
    expect(rutasInvalidas({ numeroDocumento: "1234567a" })).toContain("numeroDocumento");
    expect(rutasInvalidas({ tipoDocumento: "ruc", numeroDocumento: "20100070971" })).toContain(
      "numeroDocumento",
    );
    expect(analizar({ tipoDocumento: "ruc", numeroDocumento: "20100070970" }).success).toBe(true);
    expect(analizar({ tipoDocumento: "ce", numeroDocumento: "001234567" }).success).toBe(true);
    expect(analizar({ tipoDocumento: "pasaporte", numeroDocumento: "AB123456" }).success).toBe(
      true,
    );
  });

  it("rechaza un tipo de documento desconocido", () => {
    expect(rutasInvalidas({ tipoDocumento: "otro" })).toContain("tipoDocumento");
  });

  it("rechaza un correo inválido y un teléfono que no es número", () => {
    expect(rutasInvalidas({ correo: "ana@" })).toContain("correo");
    expect(rutasInvalidas({ telefono: "abc" })).toContain("telefono");
  });

  it("un menor de edad exige el nombre del padre, madre o apoderado", () => {
    expect(rutasInvalidas({ esMenor: "on" })).toContain("nombreApoderado");
    const r = analizar({ esMenor: "on", nombreApoderado: "Rosa Rojas" });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.esMenor).toBe(true);
  });

  it("sin ser menor, descarta el nombre del apoderado", () => {
    const r = analizar({ nombreApoderado: "Alguien" });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.nombreApoderado).toBeNull();
  });

  it("solo admite reclamo o queja, y producto o servicio", () => {
    expect(rutasInvalidas({ tipo: "sugerencia" })).toContain("tipo");
    expect(rutasInvalidas({ tipoBien: "otro" })).toContain("tipoBien");
    expect(analizar({ tipo: "queja", tipoBien: "servicio" }).success).toBe(true);
  });

  it("el monto es un importe en texto con hasta dos decimales, nunca negativo", () => {
    expect(rutasInvalidas({ montoReclamado: "-5" })).toContain("montoReclamado");
    expect(rutasInvalidas({ montoReclamado: "10.999" })).toContain("montoReclamado");
    expect(rutasInvalidas({ montoReclamado: "abc" })).toContain("montoReclamado");
  });

  it("acota el largo de los textos libres", () => {
    expect(rutasInvalidas({ detalle: "corto" })).toContain("detalle");
    expect(rutasInvalidas({ detalle: "x".repeat(2001) })).toContain("detalle");
    expect(rutasInvalidas({ pedidoConsumidor: "x".repeat(1001) })).toContain("pedidoConsumidor");
    expect(rutasInvalidas({ nombre: "x".repeat(121) })).toContain("nombre");
  });

  it("exige los campos obligatorios", () => {
    for (const campo of [
      "nombre",
      "domicilio",
      "correo",
      "descripcionBien",
      "detalle",
      "pedidoConsumidor",
    ]) {
      expect(rutasInvalidas({ [campo]: "" })).toContain(campo);
    }
  });

  it("ignora campos desconocidos en lugar de guardarlos", () => {
    const r = analizar({ costo: "10.00", margen: "0.3" });
    expect(r.success).toBe(true);
    if (r.success) expect(Object.keys(r.data)).not.toContain("costo");
  });
});
