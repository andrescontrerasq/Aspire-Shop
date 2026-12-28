import { beforeEach, expect, it, vi } from "vitest";
import { Dinero } from "@/dinero/dinero";
import type { PedidoVigente } from "@/pedidos/registro";
import { ErrorErp, type PuntosCliente } from "@/reconciliacion/cliente-erp";
import { opcionesDeCanje } from "./opciones";

const servidor = vi.hoisted(() => ({
  puedeVerPuntos: vi.fn(),
  clienteErpDePuntos: vi.fn(),
  puntosDeCliente: vi.fn(),
}));
vi.mock("./servidor", () => ({
  puedeVerPuntos: servidor.puedeVerPuntos,
  clienteErpDePuntos: servidor.clienteErpDePuntos,
}));

const CUENTA = "019b0000-0000-7000-8000-000000000001";
const PEDIDO: PedidoVigente = { numero: "PW-000001", venceEn: new Date("2026-12-28T12:00:00Z") };
const CANJE = { puntos: 250, monto: "5.00", total: "105.00" };
const PUNTOS: PuntosCliente = {
  inscrito: "si",
  disponible: 500,
  por_liberar: 0,
  valor_disponible: "10.00",
  minimo: 100,
  multiplo: 5,
  valor_punto: "0.02",
  tope_porcentaje: 30,
  terminos: { version: "v1", parrafos: ["Ganas 1 punto por cada sol."] },
};
const soles = (monto: string) => Dinero.desde(monto).formatearSoles();
const opciones = (cambios: Partial<PedidoVigente> = {}) =>
  opcionesDeCanje(CUENTA, { ...PEDIDO, ...cambios });

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  servidor.puedeVerPuntos.mockReset().mockReturnValue(true);
  servidor.puntosDeCliente.mockReset().mockResolvedValue(PUNTOS);
  servidor.clienteErpDePuntos
    .mockReset()
    .mockReturnValue({ puntosDeCliente: servidor.puntosDeCliente });
});

it("ofrece usar los puntos con las reglas que da el ERP", async () => {
  await expect(opciones()).resolves.toEqual({
    tipo: "disponible",
    disponible: 500,
    valor: soles("10.00"),
    minimo: 100,
    multiplo: 5,
    tope: 30,
  });
});

it("un canje aplicado se muestra sin preguntar al ERP y solo se edita antes de abrir el pago", async () => {
  const aplicado = {
    tipo: "aplicado",
    puntos: 250,
    descuento: soles("5.00"),
    total: soles("105.00"),
  };
  await expect(opciones({ canje: CANJE })).resolves.toEqual({ ...aplicado, editable: true });
  await expect(opciones({ canje: CANJE, pagoAbierto: true })).resolves.toEqual({
    ...aplicado,
    editable: false,
  });
  expect(servidor.puntosDeCliente).not.toHaveBeenCalled();
});

it("con el pago abierto o pasado el límite no ofrece nada ni pregunta al ERP", async () => {
  await expect(opciones({ pagoAbierto: true })).resolves.toEqual({ tipo: "nada" });
  servidor.puedeVerPuntos.mockReturnValue(false);
  await expect(opciones()).resolves.toEqual({ tipo: "nada" });
  expect(servidor.puntosDeCliente).not.toHaveBeenCalled();
});

it("sin vínculo invita a vincular", async () => {
  servidor.puntosDeCliente.mockResolvedValue(null);
  await expect(opciones()).resolves.toEqual({ tipo: "sin_vinculo" });
});

it.each([
  ["no está inscrita", { ...PUNTOS, inscrito: "no" }],
  ["no llega al mínimo", { ...PUNTOS, disponible: 99 }],
])("no ofrece nada si %s", async (_caso, puntos) => {
  servidor.puntosDeCliente.mockResolvedValue(puntos);
  await expect(opciones()).resolves.toEqual({ tipo: "nada" });
});

it("si el ERP falla o no está configurado, el pedido se puede pagar igual", async () => {
  servidor.puntosDeCliente.mockRejectedValue(new ErrorErp("El ERP no respondió.", null, true));
  await expect(opciones()).resolves.toEqual({ tipo: "nada" });
  servidor.clienteErpDePuntos.mockReturnValue(null);
  await expect(opciones()).resolves.toEqual({ tipo: "nada" });
});
