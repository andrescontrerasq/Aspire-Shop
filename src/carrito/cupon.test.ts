import { describe, expect, it, vi } from "vitest";
import { buscarSku, type Catalogo } from "@/catalogo/catalogo";
import { DEPORTES_DE_EJEMPLO, PRODUCTOS_CATALOGO } from "@/catalogo/ejemplo";
import {
  ErrorErp,
  type ClienteCheckout,
  type RespuestaDisponibilidad,
} from "@/reconciliacion/cliente-erp";
import { resolver, type Carrito } from "./carrito";
import { avisoDeCupon, consultarCupon, normalizarCupon, type ResumenCupon } from "./cupon";

const catalogo: Catalogo = {
  productos: PRODUCTOS_CATALOGO,
  deportes: Object.values(DEPORTES_DE_EJEMPLO),
};
const ZAP_40 = "EJ-ZAP-001-NEGRO-40"; // disponible
const ZAP_38 = "EJ-ZAP-001-NEGRO-38"; // agotado
const PEL_5 = "EJ-PEL-004-BLANCO-5";

const resolverCarrito = (carrito: Carrito) =>
  resolver(carrito, (codigo) => buscarSku(catalogo, codigo));

const idDe = (codigo: string) => buscarSku(catalogo, codigo)!.sku.id;

function clienteQue(
  responder: ClienteCheckout["consultarDisponibilidad"],
): Pick<ClienteCheckout, "consultarDisponibilidad"> & { llamadas: unknown[] } {
  const llamadas: unknown[] = [];
  return {
    llamadas,
    consultarDisponibilidad: (solicitud) => {
      llamadas.push(solicitud);
      return responder(solicitud);
    },
  };
}

const ok = (datos: RespuestaDisponibilidad) => () => Promise.resolve({ ok: true as const, datos });

const respuesta: RespuestaDisponibilidad = {
  lineas: [
    {
      sku_id: idDe(ZAP_40),
      precio: "59.90",
      nivel: "disponible",
      descuento: "11.98",
      participa_cupon: true,
    },
    {
      sku_id: idDe(PEL_5),
      precio: "40.00",
      nivel: "ultimas",
      descuento: "0.00",
      participa_cupon: false,
    },
  ],
  cabe_en_un_almacen: true,
  recojo: [{ local_id: "0197a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b", disponible: true }],
  cupon: { tipo: "descuento", descuento: "11.98" },
};

const carrito = resolverCarrito([
  { sku: ZAP_40, cantidad: 2 },
  { sku: PEL_5, cantidad: 1 },
  { sku: ZAP_38, cantidad: 1 },
]);

describe("normalizarCupon", () => {
  it("quita espacios y pasa a mayúsculas", () => {
    expect(normalizarCupon("  verano10 ")).toBe("VERANO10");
  });

  it.each([undefined, "", "   ", "A".repeat(41), "DOS PALABRAS", "<script>"])(
    "rechaza %j",
    (texto) => expect(normalizarCupon(texto)).toBeNull(),
  );
});

describe("consultarCupon", () => {
  it("manda solo las líneas comprables, con el id del ERP", async () => {
    const cliente = clienteQue(ok(respuesta));
    await consultarCupon({ carrito, codigo: "VERANO10", cliente, permitido: true });
    expect(cliente.llamadas).toEqual([
      {
        lineas: [
          { sku_id: idDe(ZAP_40), cantidad: 2 },
          { sku_id: idDe(PEL_5), cantidad: 1 },
        ],
        cupon: "VERANO10",
      },
    ]);
  });

  it("usa los precios y el descuento del ERP", async () => {
    const resumen = await consultarCupon({
      carrito,
      codigo: "VERANO10",
      cliente: clienteQue(ok(respuesta)),
      permitido: true,
    });
    if (resumen?.estado !== "aplicado") throw new Error("se esperaba aplicado");
    expect(resumen.subtotal.aTexto()).toBe("159.80");
    expect(resumen.descuento.aTexto()).toBe("11.98");
    expect(resumen.total.aTexto()).toBe("147.82");
    expect(resumen.envioGratis).toBe(false);
    expect(resumen.lineas.get(ZAP_40)?.subtotal.aTexto()).toBe("119.80");
    expect(resumen.lineas.get(PEL_5)?.participa).toBe(false);
  });

  it("una línea que el ERP ve agotada no suma", async () => {
    const [zapatilla, pelota] = respuesta.lineas;
    const resumen = await consultarCupon({
      carrito,
      codigo: "VERANO10",
      cliente: clienteQue(
        ok({ ...respuesta, lineas: [zapatilla!, { ...pelota!, nivel: "agotado" }] }),
      ),
      permitido: true,
    });
    if (resumen?.estado !== "aplicado") throw new Error("se esperaba aplicado");
    expect(resumen.subtotal.aTexto()).toBe("119.80");
    expect(resumen.lineas.get(PEL_5)?.agotado).toBe(true);
  });

  it("marca el envío gratis sin descontar nada ahora", async () => {
    const resumen = await consultarCupon({
      carrito,
      codigo: "ENVIOGRATIS",
      cliente: clienteQue(ok({ ...respuesta, cupon: { tipo: "envio_gratis", descuento: "0.00" } })),
      permitido: true,
    });
    if (resumen?.estado !== "aplicado") throw new Error("se esperaba aplicado");
    expect(resumen.envioGratis).toBe(true);
    expect(resumen.total.aTexto()).toBe("159.80");
  });

  it("explica con el mensaje del ERP por qué no vale el cupón", async () => {
    const resumen = await consultarCupon({
      carrito,
      codigo: "ENERO",
      cliente: clienteQue(() =>
        Promise.resolve({
          ok: false,
          error: { error: "cupon_invalido", mensaje: "Este cupón ya venció" },
        }),
      ),
      permitido: true,
    });
    expect(resumen).toEqual({
      estado: "rechazado",
      codigo: "ENERO",
      mensaje: "Este cupón ya venció",
    });
  });

  it.each([
    ["el ERP no responde", () => Promise.reject(new ErrorErp("x", null, true))],
    ["faltan líneas en la respuesta", ok({ ...respuesta, lineas: [] })],
    ["no viene el cupón en la respuesta", ok({ ...respuesta, cupon: undefined })],
  ])("no inventa montos si %s", async (_, responder) => {
    const resumen = await consultarCupon({
      carrito,
      codigo: "VERANO10",
      cliente: clienteQue(responder),
      permitido: true,
    });
    expect(resumen?.estado).toBe("no_verificado");
  });

  it("sin ERP configurado no verifica", async () => {
    const resumen = await consultarCupon({
      carrito,
      codigo: "VERANO10",
      cliente: null,
      permitido: true,
    });
    expect(resumen?.estado).toBe("no_verificado");
  });

  it("pasado el límite de intentos no llama al ERP", async () => {
    const consultar = vi.fn(ok(respuesta));
    const resumen = await consultarCupon({
      carrito,
      codigo: "VERANO10",
      cliente: { consultarDisponibilidad: consultar },
      permitido: false,
    });
    expect(resumen?.estado).toBe("no_verificado");
    expect(consultar).not.toHaveBeenCalled();
  });

  it("sin líneas comprables no hay nada que consultar", async () => {
    const consultar = vi.fn(ok(respuesta));
    const resumen = await consultarCupon({
      carrito: resolverCarrito([{ sku: ZAP_38, cantidad: 1 }]),
      codigo: "VERANO10",
      cliente: { consultarDisponibilidad: consultar },
      permitido: true,
    });
    expect(resumen).toBeNull();
    expect(consultar).not.toHaveBeenCalled();
  });
});

describe("avisoDeCupon", () => {
  const INVALIDO = "Ese código no es válido. Usa solo letras, números y guiones.";
  const rechazado: ResumenCupon = {
    estado: "rechazado",
    codigo: "VIEJO",
    mensaje: "Este cupón ya venció",
  };
  const aplicado = { estado: "aplicado", codigo: "VERANO10" } as ResumenCupon;

  it("sin cupón no dice nada", () => {
    expect(avisoDeCupon(null, false)).toBe("");
  });

  it("dice que se aplicó o por qué no", () => {
    expect(avisoDeCupon(aplicado, false)).toBe("Cupón VERANO10 aplicado.");
    expect(avisoDeCupon(rechazado, false)).toBe("Este cupón ya venció");
  });

  it("con un código mal escrito aclara que el anterior sigue aplicado", () => {
    expect(avisoDeCupon(aplicado, true)).toBe(`${INVALIDO} Sigue aplicado el cupón VERANO10.`);
  });

  it("no lo dice si el anterior no estaba aplicado", () => {
    expect(avisoDeCupon(null, true)).toBe(INVALIDO);
    expect(avisoDeCupon(rechazado, true)).toBe(INVALIDO);
  });
});
