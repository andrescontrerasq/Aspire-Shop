import {
  ErrorErp,
  type ClienteCompras,
  type ErrorDeNegocio,
  type PaginaCompras,
} from "@/reconciliacion/cliente-erp";
import type { DocumentoDeCompras } from "./formulario";

// Vínculo entre la cuenta y la ficha del ERP (mis-compras.md del ERP, secciones 2 y 3). La tienda no
// guarda el vínculo, el documento, el código ni las compras: se pregunta al ERP cada vez, porque el
// vínculo puede pasar a otra cuenta (M3). `clienteId` sale siempre de la sesión.

type MotivoCodigo = Extract<ErrorDeNegocio, { error: "codigo_invalido" }>["detalle"]["motivo"];

export type ResultadoPedirCodigo =
  | { tipo: "enviado"; correo: string }
  /** El ERP no dice si el documento no es cliente o no tiene correo (M4). */
  | { tipo: "no_enviado" }
  | { tipo: "limite" }
  | { tipo: "falla" };
export type ResultadoConfirmar = "vinculado" | MotivoCodigo | "limite" | "falla";
export type ResultadoCompras =
  { tipo: "compras"; pagina: PaginaCompras } | { tipo: "sin_vinculo" } | { tipo: "falla" };

/** Una falla del ERP se vuelve un resultado y deja rastro sin datos personales; otro error sigue. */
function fallaDelErp(error: unknown, accion: string): "limite" | "falla" {
  if (!(error instanceof ErrorErp)) throw error;
  console.error(`[compras] ${accion}: estado ${error.estado ?? "sin respuesta"}`);
  return error.estado === 429 ? "limite" : "falla";
}

export async function pedirCodigo(
  erp: ClienteCompras,
  clienteId: string,
  documento: DocumentoDeCompras,
): Promise<ResultadoPedirCodigo> {
  try {
    const r = await erp.pedirCodigoDeCompras({
      cliente_web_id: clienteId,
      tipo_documento: documento.tipoDocumento,
      numero_documento: documento.numeroDocumento,
    });
    if (!r.ok) return { tipo: "falla" };
    return r.datos.enviado ? { tipo: "enviado", correo: r.datos.correo } : { tipo: "no_enviado" };
  } catch (error) {
    return { tipo: fallaDelErp(error, "pedir código") };
  }
}

export async function confirmarCodigo(
  erp: ClienteCompras,
  clienteId: string,
  codigo: string,
): Promise<ResultadoConfirmar> {
  let resultado: ResultadoConfirmar;
  try {
    const r = await erp.confirmarCodigoDeCompras(clienteId, codigo);
    if (r.ok) return "vinculado";
    resultado = r.error.error === "codigo_invalido" ? r.error.detalle.motivo : "falla";
  } catch (error) {
    resultado = fallaDelErp(error, "confirmar código");
  }
  // Respuesta perdida o doble envío: el código pudo servir. Se pregunta en vez de repetirlo.
  if (resultado === "falla" || resultado === "usado") {
    const compras = await leerCompras(erp, clienteId, null);
    if (compras.tipo === "compras") return "vinculado";
  }
  return resultado;
}

export async function leerCompras(
  erp: ClienteCompras,
  clienteId: string,
  cursor: string | null,
): Promise<ResultadoCompras> {
  try {
    const pagina = await erp.comprasDeCliente(clienteId, cursor);
    return pagina ? { tipo: "compras", pagina } : { tipo: "sin_vinculo" };
  } catch (error) {
    // El cursor viene de la URL: uno inventado no es una falla.
    if (cursor !== null && error instanceof ErrorErp && error.estado === 422) {
      return leerCompras(erp, clienteId, null);
    }
    fallaDelErp(error, "leer compras");
    return { tipo: "falla" };
  }
}

export async function quitarVinculo(erp: ClienteCompras, clienteId: string): Promise<boolean> {
  try {
    await erp.desvincularCompras(clienteId);
    return true;
  } catch (error) {
    fallaDelErp(error, "desvincular");
    return false;
  }
}
