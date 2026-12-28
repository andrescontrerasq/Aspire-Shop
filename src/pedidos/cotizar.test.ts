import { describe, expect, it } from "vitest";
import { Dinero } from "@/dinero/dinero";
import {
  ErrorErp,
  type ClienteCheckout,
  type ErrorDeNegocio,
  type RespuestaCotizacionEnvio,
  type RespuestaDisponibilidad,
} from "@/reconciliacion/cliente-erp";
import { cotizarPedido } from "./cotizar";

const A = "3e1c6f4b-5a7d-4c9e-8f4a-0b8d6e5f4a3b";
const B = "4f2d7a5c-6b8e-4daf-9a5b-1c9e7f6a5b4c";
const LINEAS = [
  { skuId: A, cantidad: 1 },
  { skuId: B, cantidad: 2 },
];

const disponibilidad: RespuestaDisponibilidad = {
  lineas: [
    { sku_id: A, precio: "199.90", nivel: "disponible" },
    { sku_id: B, precio: "19.90", nivel: "ultimas" },
  ],
  cabe_en_un_almacen: true,
  recojo: [{ local_id: "0197a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b", disponible: true }],
};
const envio: RespuestaCotizacionEnvio = { envio: "10.00", motivo: "tarifa", plazo: null };

function erp(
  d: RespuestaDisponibilidad | ErrorDeNegocio | "falla" = disponibilidad,
  e: RespuestaCotizacionEnvio | ErrorDeNegocio = envio,
) {
  const pedidos: unknown[] = [];
  const cliente: Pick<ClienteCheckout, "consultarDisponibilidad" | "cotizarEnvio"> = {
    consultarDisponibilidad: (s) => {
      pedidos.push(s);
      if (d === "falla") return Promise.reject(new ErrorErp("x", null, true));
      return Promise.resolve("error" in d ? { ok: false, error: d } : { ok: true, datos: d });
    },
    cotizarEnvio: (s) => {
      pedidos.push(s);
      return Promise.resolve("error" in e ? { ok: false, error: e } : { ok: true, datos: e });
    },
  };
  return { cliente, pedidos };
}

const cotizar = (cliente: ReturnType<typeof erp>["cliente"], cupon: string | null = null) =>
  cotizarPedido({ erp: cliente, lineas: LINEAS, cupon, ubigeo: "150122" });

describe("cotizarPedido", () => {
  it("suma con los precios del ERP y el envío al distrito", async () => {
    const e = erp();
    await expect(cotizar(e.cliente)).resolves.toMatchObject({
      estado: "listo",
      lineas: [
        { sku_id: A, cantidad: 1, precio_unitario_esperado: "199.90" },
        { sku_id: B, cantidad: 2, precio_unitario_esperado: "19.90" },
      ],
      productos: Dinero.desde("239.70"),
      envio: Dinero.desde("10.00"),
      total: Dinero.desde("249.70"),
    });
    expect(e.pedidos[1]).toEqual({
      entrega: "despacho",
      ubigeo: "150122",
      total_productos: "239.70",
    });
  });

  it("resta el cupón antes de cotizar el envío", async () => {
    const e = erp({ ...disponibilidad, cupon: { tipo: "descuento", descuento: "20.00" } });
    await expect(cotizar(e.cliente, "VERANO10")).resolves.toMatchObject({
      descuento: Dinero.desde("20.00"),
      total: Dinero.desde("229.70"),
    });
    expect(e.pedidos[1]).toMatchObject({ total_productos: "219.70" });
  });

  it("con cupón de envío gratis espera envío cero", async () => {
    const e = erp({ ...disponibilidad, cupon: { tipo: "envio_gratis", descuento: "0.00" } });
    await expect(cotizar(e.cliente, "GRATIS")).resolves.toMatchObject({
      envio: Dinero.desde("0.00"),
      total: Dinero.desde("239.70"),
    });
  });

  it.each<[string, Parameters<typeof erp>]>([
    ["cupón rechazado", [{ error: "cupon_invalido", mensaje: "Este cupón ya venció" }]],
    ["sin cobertura", [disponibilidad, { error: "envio_sin_cobertura", mensaje: "No llegamos" }]],
    [
      "línea agotada",
      [{ ...disponibilidad, lineas: [{ sku_id: A, precio: "1.00", nivel: "agotado" }] }],
    ],
    ["no cabe en un almacén", [{ ...disponibilidad, cabe_en_un_almacen: false }]],
    [
      "falta una línea",
      [{ ...disponibilidad, lineas: [{ sku_id: A, precio: "1.00", nivel: "disponible" }] }],
    ],
    ["el ERP no responde", ["falla"]],
  ])("no deja confirmar: %s", async (_, args) => {
    const resultado = await cotizar(erp(...args).cliente);
    expect(resultado.estado).toBe("no_disponible");
  });
});
