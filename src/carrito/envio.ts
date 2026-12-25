import {
  DEPARTAMENTOS,
  DISTRITOS_LIMA_CALLAO,
  PROVINCIAS_LIMA,
} from "../../contratos/esquemas/ubigeos";
import { Dinero } from "@/dinero/dinero";
import type { ClienteCheckout } from "@/reconciliacion/cliente-erp";

// Envío del carrito (spec envios.md). El ERP cotiza siempre: aquí no se guardan tarifas ni zonas.
// El tarifario va por distrito en Lima y Callao, «Lima provincias» en el resto de Lima y por
// departamento en lo demás, así que basta una sola lista de destinos.

export type OpcionDestino = { valor: string; nombre: string };

const ordenar = (opciones: OpcionDestino[]) =>
  opciones.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

const distritos = (prefijo: string) =>
  ordenar(
    Object.entries(DISTRITOS_LIMA_CALLAO)
      .filter(([ubigeo]) => ubigeo.startsWith(prefijo))
      .map(([valor, nombre]) => ({ valor, nombre })),
  );

export const GRUPOS_DESTINO: readonly { nombre: string; opciones: readonly OpcionDestino[] }[] = [
  { nombre: "Lima Metropolitana (distrito)", opciones: distritos("1501") },
  { nombre: "Callao (distrito)", opciones: distritos("0701") },
  {
    nombre: "Lima provincias",
    // Para el ERP basta la provincia: se manda un ubigeo cualquiera de ella.
    opciones: ordenar(
      Object.entries(PROVINCIAS_LIMA).map(([codigo, nombre]) => ({ valor: `${codigo}01`, nombre })),
    ),
  },
  {
    nombre: "Otros departamentos",
    opciones: ordenar(
      Object.entries(DEPARTAMENTOS)
        .filter(([codigo]) => codigo !== "15" && codigo !== "07")
        .map(([codigo, nombre]) => ({ valor: `${codigo}0101`, nombre })),
    ),
  },
];

const NOMBRES = new Map(
  GRUPOS_DESTINO.flatMap((grupo) => grupo.opciones).map((o) => [o.valor, o.nombre]),
);

export const VALOR_RECOJO = "recojo";

export type Entrega = { tipo: "recojo" } | { tipo: "despacho"; ubigeo: string; lugar: string };

/** Solo acepta un valor de la lista: la cookie y el formulario son entrada externa. */
export function leerEntrega(valor: string | undefined): Entrega | null {
  if (valor === VALOR_RECOJO) return { tipo: "recojo" };
  const lugar = valor === undefined ? undefined : NOMBRES.get(valor);
  return lugar === undefined ? null : { tipo: "despacho", ubigeo: valor!, lugar };
}

export type ResumenEnvio =
  | {
      estado: "cotizado";
      envio: Dinero;
      motivo: "tarifa" | "monto" | "recojo";
      plazo: string | null;
    }
  | { estado: "sin_cobertura" | "no_verificado"; mensaje: string };

const SIN_COTIZAR = "No pudimos calcular el envío ahora. Lo confirmamos al pagar.";
const SIN_TOTAL = "Calcularemos el envío cuando tengamos el precio de tus productos.";
const DEMASIADOS = "Demasiadas consultas de envío. Espera un minuto y vuelve a probar.";

/** Nunca lanza por una falla del ERP. `totalProductos` va ya con el cupón. */
export async function consultarEnvio({
  entrega,
  totalProductos,
  cliente,
  permitido,
}: {
  entrega: Entrega;
  totalProductos: Dinero | null;
  cliente: Pick<ClienteCheckout, "cotizarEnvio"> | null;
  permitido: boolean;
}): Promise<ResumenEnvio> {
  if (!totalProductos) return { estado: "no_verificado", mensaje: SIN_TOTAL };
  if (!permitido) return { estado: "no_verificado", mensaje: DEMASIADOS };
  if (!cliente) return { estado: "no_verificado", mensaje: SIN_COTIZAR };

  const total_productos = totalProductos.aTexto();
  try {
    const resultado = await cliente.cotizarEnvio(
      entrega.tipo === "recojo"
        ? { entrega: "recojo", total_productos }
        : { entrega: "despacho", ubigeo: entrega.ubigeo, total_productos },
    );
    if (!resultado.ok) {
      return resultado.error.error === "envio_sin_cobertura"
        ? { estado: "sin_cobertura", mensaje: resultado.error.mensaje }
        : { estado: "no_verificado", mensaje: SIN_COTIZAR };
    }
    const { envio, motivo, plazo } = resultado.datos;
    return { estado: "cotizado", envio: Dinero.desde(envio), motivo, plazo: plazo?.texto ?? null };
  } catch {
    return { estado: "no_verificado", mensaje: SIN_COTIZAR };
  }
}
