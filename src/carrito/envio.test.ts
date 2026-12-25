import { describe, expect, it, vi } from "vitest";
import { Dinero } from "@/dinero/dinero";
import {
  ErrorErp,
  type ClienteCheckout,
  type RespuestaCotizacionEnvio,
} from "@/reconciliacion/cliente-erp";
import { GRUPOS_DESTINO, consultarEnvio, leerEntrega } from "./envio";

const total = Dinero.desde("120.00");

const ok = (datos: RespuestaCotizacionEnvio) => () => Promise.resolve({ ok: true as const, datos });

const tarifa: RespuestaCotizacionEnvio = {
  envio: "10.00",
  motivo: "tarifa",
  plazo: { dias_min: 1, dias_max: 2, texto: "1 a 2 días hábiles" },
};

const consultar = (
  responder: ClienteCheckout["cotizarEnvio"],
  valor = "150122",
  extra: Partial<Parameters<typeof consultarEnvio>[0]> = {},
) =>
  consultarEnvio({
    entrega: leerEntrega(valor)!,
    totalProductos: total,
    cliente: { cotizarEnvio: responder },
    permitido: true,
    ...extra,
  });

describe("destinos", () => {
  const todos = GRUPOS_DESTINO.flatMap((grupo) => grupo.opciones);

  it("ofrece distritos de Lima y Callao, provincias de Lima y los demás departamentos", () => {
    expect(todos.find((o) => o.valor === "150122")?.nombre).toBe("Miraflores");
    expect(todos.find((o) => o.valor === "150501")?.nombre).toBe("Cañete");
    expect(todos.find((o) => o.valor === "040101")?.nombre).toBe("Arequipa");
  });

  it("no ofrece Lima ni Callao como departamento (van por distrito)", () => {
    expect(todos.some((o) => o.valor === "150101" && o.nombre === "Lima")).toBe(true);
    const departamentos = GRUPOS_DESTINO.at(-1)!.opciones.map((o) => o.valor.slice(0, 2));
    expect(departamentos).not.toContain("15");
    expect(departamentos).not.toContain("07");
  });

  it("todos los valores son ubigeos de 6 dígitos sin repetir", () => {
    expect(todos.every((o) => /^\d{6}$/.test(o.valor))).toBe(true);
    expect(new Set(todos.map((o) => o.valor)).size).toBe(todos.length);
  });
});

describe("leerEntrega", () => {
  it("reconoce el recojo y un destino de la lista", () => {
    expect(leerEntrega("recojo")).toEqual({ tipo: "recojo" });
    expect(leerEntrega("150122")).toEqual({
      tipo: "despacho",
      ubigeo: "150122",
      lugar: "Miraflores",
    });
  });

  it.each([undefined, "", "159999", "Miraflores", "1501220"])("descarta %j", (valor) =>
    expect(leerEntrega(valor)).toBeNull(),
  );
});

describe("consultarEnvio", () => {
  it("manda el ubigeo y el total de productos", async () => {
    const cotizar = vi.fn(ok(tarifa));
    await consultar(cotizar);
    expect(cotizar).toHaveBeenCalledWith({
      entrega: "despacho",
      ubigeo: "150122",
      total_productos: "120.00",
    });
  });

  it("el recojo no lleva ubigeo", async () => {
    const cotizar = vi.fn(ok({ envio: "0.00", motivo: "recojo", plazo: null }));
    const envio = await consultar(cotizar, "recojo");
    expect(cotizar).toHaveBeenCalledWith({ entrega: "recojo", total_productos: "120.00" });
    expect(envio).toMatchObject({ estado: "cotizado", motivo: "recojo", plazo: null });
  });

  it("devuelve el costo y el plazo del ERP", async () => {
    const envio = await consultar(ok(tarifa));
    if (envio.estado !== "cotizado") throw new Error("se esperaba cotizado");
    expect(envio.envio.aTexto()).toBe("10.00");
    expect(envio.plazo).toBe("1 a 2 días hábiles");
  });

  it("explica que no hay cobertura con el mensaje del ERP", async () => {
    const envio = await consultar(() =>
      Promise.resolve({
        ok: false,
        error: { error: "envio_sin_cobertura", mensaje: "Por ahora no hacemos envíos a Ucayali" },
      }),
    );
    expect(envio).toEqual({
      estado: "sin_cobertura",
      mensaje: "Por ahora no hacemos envíos a Ucayali",
    });
  });

  it("no inventa un costo si el ERP falla", async () => {
    const envio = await consultar(() => Promise.reject(new ErrorErp("x", null, true)));
    expect(envio.estado).toBe("no_verificado");
  });

  it.each([
    ["sin total de productos", { totalProductos: null }],
    ["sin ERP configurado", { cliente: null }],
    ["pasado el límite", { permitido: false }],
  ])("no llama al ERP %s", async (_, extra) => {
    const cotizar = vi.fn(ok(tarifa));
    const envio = await consultar(cotizar, "150122", extra);
    expect(envio.estado).toBe("no_verificado");
    expect(cotizar).not.toHaveBeenCalled();
  });
});
