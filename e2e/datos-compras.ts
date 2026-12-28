import { randomInt } from "node:crypto";
import { z } from "zod";
import { compraCliente, type CompraCliente } from "../contratos/esquemas";
import { PUERTO_ERP } from "./datos-pago";

// Datos de las e2e de «Mis compras»: cada prueba usa su propia ficha en el ERP falso.

export const CODIGO_E2E = "012345";
const CONTROL = `http://127.0.0.1:${PUERTO_ERP}/control-compras`;

export const controlFicha = z.strictObject({
  /** Correo enmascarado, o null si la ficha no tiene uno verificable. */
  correo: z.string().nullable(),
  compras: z.array(compraCliente),
  /** El programa de puntos de la ficha. */
  puntos: z.strictObject({
    inscrito: z.enum(["no", "si", "retirado"]),
    disponible: z.number().int(),
    porLiberar: z.number().int(),
    /** Versión vigente de los términos. */
    terminos: z.string(),
  }),
  /** Leer las compras o los puntos responde 500. */
  caido: z.boolean(),
});
export type ControlFicha = z.infer<typeof controlFicha>;

export const SIN_PUNTOS: ControlFicha["puntos"] = {
  inscrito: "no",
  disponible: 0,
  porLiberar: 0,
  terminos: "v1",
};

export async function sembrarFicha(
  cambios: Partial<ControlFicha> = {},
  dni = String(randomInt(10_000_000, 100_000_000)),
): Promise<string> {
  const ficha: ControlFicha = {
    correo: "a**@x.pe",
    compras: [],
    puntos: SIN_PUNTOS,
    caido: false,
    ...cambios,
  };
  const r = await fetch(`${CONTROL}/${dni}`, { method: "PUT", body: JSON.stringify(ficha) });
  if (!r.ok) throw new Error(`El ERP falso respondió ${r.status}`);
  return dni;
}

export async function estaVinculada(dni: string): Promise<boolean> {
  const r = await fetch(`${CONTROL}/${dni}`);
  return ((await r.json()) as { vinculada: boolean }).vinculada;
}

export function compraDe(producto: string, cambios: Partial<CompraCliente> = {}): CompraCliente {
  return {
    fecha: "2026-12-20T03:00:00.000Z",
    canal: "tienda",
    local: "Tienda de Prueba",
    comprobante: { tipo: "boleta", numero: "B001-00000245" },
    total: "289.90",
    estado: "emitido",
    pedido: null,
    lineas: [
      {
        producto,
        talla: "40",
        color: "Negro",
        cantidad: 1,
        precio_unitario: "289.90",
        descuento: "0.00",
        total: "289.90",
      },
    ],
    notas_credito: [],
    ...cambios,
  };
}
