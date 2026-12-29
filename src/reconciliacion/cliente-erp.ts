import {
  consultaQuitarCanjePuntos,
  errorApi,
  NumeroPedidoWeb,
  paginaInstantanea,
  respuestaCancelacion,
  respuestaCanjePuntos,
  respuestaComprasCliente,
  respuestaConfirmarCanjePuntos,
  respuestaConfirmarPago,
  respuestaConfirmarVerificacion,
  respuestaCotizacionEnvio,
  respuestaDesvinculo,
  respuestaDisponibilidad,
  respuestaEstadoPedido,
  respuestaFormularioPago,
  respuestaInscripcionPuntos,
  respuestaLocales,
  respuestaPedidoCreado,
  respuestaPuntosCliente,
  respuestaQuitarCanjePuntos,
  respuestaReconciliacion,
  respuestaVerificacion,
  solicitudCancelacion,
  solicitudCanjePuntos,
  solicitudConfirmarCanjePuntos,
  solicitudConfirmarPago,
  solicitudConfirmarVerificacion,
  solicitudCotizacionEnvio,
  solicitudDisponibilidad,
  solicitudInscripcionPuntos,
  solicitudPedido,
  solicitudReconciliacion,
  solicitudVerificacion,
  Uuid,
} from "../../contratos/esquemas";
import type { z } from "zod";

// Cliente de la API del ERP para la reconciliación (spec tienda.md, secciones 5.1, 8 y 8.1). Toda
// respuesta se valida con el contrato. Los errores nunca llevan el token, la URL ni el cuerpo.

export type PaginaInstantanea = z.infer<typeof paginaInstantanea>;
export type InformeReconciliacion = z.infer<typeof solicitudReconciliacion>;
export type RespuestaInforme = z.infer<typeof respuestaReconciliacion>;
export type SolicitudDisponibilidad = z.input<typeof solicitudDisponibilidad>;
export type RespuestaDisponibilidad = z.infer<typeof respuestaDisponibilidad>;
export type SolicitudCotizacionEnvio = z.input<typeof solicitudCotizacionEnvio>;
export type RespuestaCotizacionEnvio = z.infer<typeof respuestaCotizacionEnvio>;
export type SolicitudPedido = z.input<typeof solicitudPedido>;
export type RespuestaPedidoCreado = z.infer<typeof respuestaPedidoCreado>;
export type LocalDeRecojo = z.infer<typeof respuestaLocales>["locales"][number];
export type MotivoCancelacion = z.infer<typeof solicitudCancelacion>["motivo"];
export type RespuestaCancelacion = z.infer<typeof respuestaCancelacion>;
export type FormularioPago = z.infer<typeof respuestaFormularioPago>;
export type SolicitudConfirmarPago = z.infer<typeof solicitudConfirmarPago>;
export type RespuestaConfirmarPago = z.infer<typeof respuestaConfirmarPago>;
export type EstadoPedidoErp = z.infer<typeof respuestaEstadoPedido>;
export type SolicitudVerificacion = z.input<typeof solicitudVerificacion>;
export type RespuestaVerificacion = z.infer<typeof respuestaVerificacion>;
export type PaginaCompras = z.infer<typeof respuestaComprasCliente>;
export type PuntosCliente = z.infer<typeof respuestaPuntosCliente>;
export type CodigoDeCanje = z.infer<typeof respuestaCanjePuntos>;
export type CanjeReservado = z.infer<typeof respuestaConfirmarCanjePuntos>;
export type ErrorDeNegocio = z.infer<typeof errorApi>;

/**
 * Lo que el ERP puede contestar con una regla de negocio (cupón vencido, destino sin cobertura):
 * se devuelve como resultado para que la pantalla lo explique. Las fallas técnicas (red, 5xx,
 * token, formato) siguen lanzando `ErrorErp`.
 */
export type ResultadoApi<T> = { ok: true; datos: T } | { ok: false; error: ErrorDeNegocio };

/** Errores de la frontera que no son una regla de negocio: se tratan como falla técnica. */
const ERRORES_TECNICOS = new Set<string>([
  "no_autorizado",
  "limite_excedido",
  "solicitud_invalida",
  "cuerpo_muy_grande",
  "tiempo_agotado",
  "no_encontrado",
  "error_interno",
]);

export class ErrorErp extends Error {
  override readonly name = "ErrorErp";
  constructor(
    mensaje: string,
    /** Estado HTTP, o null si no hubo respuesta. */
    readonly estado: number | null,
    /** Si vale la pena volver a intentar (red, 5xx o 429). */
    readonly reintentable: boolean,
    /** Regla de negocio que el ERP explicó (cupón vencido, destino sin cobertura). */
    readonly negocio?: ErrorDeNegocio,
  ) {
    super(mensaje);
  }
}

export type OpcionesCliente = {
  url: string;
  token: string;
  fetch?: typeof fetch;
  esperar?: (ms: number) => Promise<void>;
  timeoutMs?: number;
  /** Intentos por solicitud ante errores de red, 5xx o 429. */
  intentos?: number;
  /** Página pedida al ERP (máximo 500). */
  limite?: number;
};

export type ClienteReconciliacion = {
  pagina: (cursor: string | null) => Promise<PaginaInstantanea>;
  informar: (informe: InformeReconciliacion) => Promise<RespuestaInforme>;
};

export type ClienteCheckout = {
  /** `POST /v1/disponibilidad`: consulta del carrito, con cupón opcional. No reserva nada. */
  consultarDisponibilidad: (
    solicitud: SolicitudDisponibilidad,
  ) => Promise<ResultadoApi<RespuestaDisponibilidad>>;
  /** `POST /v1/envio/cotizacion`: el envío que pagaría la clienta. */
  cotizarEnvio: (
    solicitud: SolicitudCotizacionEnvio,
  ) => Promise<ResultadoApi<RespuestaCotizacionEnvio>>;
  /** `GET /v1/locales`: las tiendas activas donde se recoge, en el orden del ERP. */
  localesDeRecojo: () => Promise<LocalDeRecojo[]>;
  /**
   * `POST /v1/pedidos`: crea el pedido y reserva el stock. Los reintentos ante fallas repiten la
   * misma clave, así el ERP no duplica; si la clienta confirma montos nuevos, va otra clave.
   */
  crearPedido: (
    solicitud: SolicitudPedido,
    claveIdempotencia: string,
  ) => Promise<ResultadoApi<RespuestaPedidoCreado>>;
  /** `POST /v1/pedidos/{id}/cancelar`: libera la reserva. Cancelar dos veces responde igual. */
  cancelarPedido: (
    pedidoId: string,
    motivo: MotivoCancelacion,
  ) => Promise<ResultadoApi<RespuestaCancelacion>>;
  /** `POST /v1/pedidos/{id}/pago`: el formulario por el total que guardó el ERP. Sin cuerpo. */
  pedirFormularioPago: (pedidoId: string) => Promise<ResultadoApi<FormularioPago>>;
  /** `POST /v1/pedidos/{id}/pago/confirmar`: reenvía la respuesta firmada. Repetirla no duplica. */
  confirmarPago: (
    pedidoId: string,
    respuesta: SolicitudConfirmarPago,
  ) => Promise<ResultadoApi<RespuestaConfirmarPago>>;
  /** `GET /v1/pedidos/{id}`: estado y comprobante. */
  consultarPedido: (pedidoId: string) => Promise<EstadoPedidoErp>;
};

/** «Mis compras» (mis-compras.md del ERP). La cuenta siempre es la de la sesión. */
export type ClienteCompras = {
  /**
   * `POST /v1/clientes/verificacion`: el ERP manda un código al correo que ya tenía la ficha. No se
   * reintenta: repetir manda otro correo.
   */
  pedirCodigoDeCompras: (
    solicitud: SolicitudVerificacion,
  ) => Promise<ResultadoApi<RespuestaVerificacion>>;
  /** `POST /v1/clientes/verificacion/confirmar`. No se reintenta: repetir gasta otro intento. */
  confirmarCodigoDeCompras: (
    clienteWebId: string,
    codigo: string,
  ) => Promise<ResultadoApi<{ vinculado: true }>>;
  /** `GET /v1/clientes/{id}/compras`: 20 por página, o null si la cuenta no está vinculada. */
  comprasDeCliente: (clienteWebId: string, cursor: string | null) => Promise<PaginaCompras | null>;
  /** `DELETE /v1/clientes/{id}/vinculo`: repetirlo responde igual. */
  desvincularCompras: (clienteWebId: string) => Promise<void>;
};

/**
 * Puntos (puntos.md del ERP, sección 10). Solo con la cuenta vinculada por «Mis compras»: sin
 * vínculo, o con el pedido de otra cuenta, el ERP responde 404 (`ErrorErp` con `estado` 404).
 */
export type ClientePuntos = {
  /** `GET /v1/clientes/{id}/puntos`, o null si la cuenta no está vinculada. */
  puntosDeCliente: (clienteWebId: string) => Promise<PuntosCliente | null>;
  /** `POST /v1/clientes/{id}/puntos/inscripcion`, con la versión de los términos que se mostró. */
  inscribirEnPuntos: (
    clienteWebId: string,
    terminosVersion: string,
  ) => Promise<ResultadoApi<{ inscrito: true }>>;
  /** `POST /v1/pedidos/{id}/puntos`. No se reintenta: repetir manda otro correo. */
  pedirCodigoDeCanje: (
    pedidoId: string,
    clienteWebId: string,
    puntos: number,
  ) => Promise<ResultadoApi<CodigoDeCanje>>;
  /** `POST /v1/pedidos/{id}/puntos/confirmar`. No se reintenta: repetir gasta otro intento. */
  confirmarCodigoDeCanje: (
    pedidoId: string,
    clienteWebId: string,
    codigo: string,
  ) => Promise<ResultadoApi<CanjeReservado>>;
  /** `DELETE /v1/pedidos/{id}/puntos`: suelta el código o la reserva. Repetirlo responde igual. */
  quitarCanje: (pedidoId: string, clienteWebId: string) => Promise<ResultadoApi<{ quitado: true }>>;
};

export type ClienteErp = ClienteReconciliacion & ClienteCheckout & ClienteCompras & ClientePuntos;

const ESPERA_ENTRE_INTENTOS_MS = [2_000, 10_000, 30_000];
const ESPERA_MAXIMA_429_MS = 60_000;

const dormir = (ms: number) => new Promise<void>((listo) => setTimeout(listo, ms));

async function leerErrorDeNegocio(
  respuesta: Response,
  formatoEsNegocio: boolean,
): Promise<ErrorDeNegocio | null> {
  try {
    const analizado = errorApi.safeParse(await respuesta.json());
    if (!analizado.success) return null;
    const { error } = analizado.data;
    if (formatoEsNegocio && error === "solicitud_invalida") return analizado.data;
    return ERRORES_TECNICOS.has(error) ? null : analizado.data;
  } catch {
    return null;
  }
}

export function crearClienteErp(opciones: OpcionesCliente): ClienteErp {
  const base = opciones.url.replace(/\/+$/, "");
  const hacerFetch = opciones.fetch ?? fetch;
  const esperar = opciones.esperar ?? dormir;
  const timeoutMs = opciones.timeoutMs ?? 30_000;
  const intentos = opciones.intentos ?? 4;
  const limite = opciones.limite ?? 500;

  /** Solo las llamadas de checkout piden distinguir una regla de negocio de una falla. */
  async function solicitarNegocio<T>(
    ruta: string,
    cuerpo: unknown,
    esquema: z.ZodType<T>,
    {
      metodo = "POST",
      cabeceras = {},
      intentosMaximos,
      formatoEsNegocio,
    }: {
      metodo?: "POST" | "DELETE";
      cabeceras?: Record<string, string>;
      intentosMaximos?: number;
      formatoEsNegocio?: boolean;
    } = {},
  ): Promise<ResultadoApi<T>> {
    let respuesta: unknown;
    try {
      respuesta = await solicitar(
        ruta,
        {
          method: metodo,
          headers: { ...cabeceras, "content-type": "application/json" },
          body: JSON.stringify(cuerpo),
        },
        { leerNegocio: true, intentosMaximos, formatoEsNegocio },
      );
    } catch (error) {
      if (error instanceof ErrorErp && error.negocio) return { ok: false, error: error.negocio };
      throw error;
    }
    const datos = esquema.safeParse(respuesta);
    if (!datos.success) {
      throw new ErrorErp("La respuesta del ERP no cumple el contrato.", 200, false);
    }
    return { ok: true, datos: datos.data };
  }

  async function solicitar(
    ruta: string,
    init: RequestInit,
    {
      leerNegocio = false,
      intentosMaximos = intentos,
      formatoEsNegocio = false,
    }: { leerNegocio?: boolean; intentosMaximos?: number; formatoEsNegocio?: boolean } = {},
  ): Promise<unknown> {
    for (let intento = 1; ; intento++) {
      let respuesta: Response;
      try {
        respuesta = await hacerFetch(`${base}${ruta}`, {
          ...init,
          redirect: "error",
          signal: AbortSignal.timeout(timeoutMs),
          headers: {
            ...init.headers,
            accept: "application/json",
            authorization: `Bearer ${opciones.token}`,
          },
        });
      } catch {
        if (intento >= intentosMaximos) throw new ErrorErp("El ERP no respondió.", null, true);
        await esperar(ESPERA_ENTRE_INTENTOS_MS[intento - 1] ?? 30_000);
        continue;
      }

      if (respuesta.ok) {
        try {
          return await respuesta.json();
        } catch {
          throw new ErrorErp("La respuesta del ERP no es JSON.", respuesta.status, false);
        }
      }

      const reintentable = respuesta.status === 429 || respuesta.status >= 500;
      if (leerNegocio && respuesta.status >= 400 && respuesta.status < 500 && !reintentable) {
        const negocio = await leerErrorDeNegocio(respuesta, formatoEsNegocio);
        if (negocio) {
          throw new ErrorErp(
            `El ERP respondió ${respuesta.status}.`,
            respuesta.status,
            false,
            negocio,
          );
        }
      } else {
        await respuesta.body?.cancel();
      }
      if (!reintentable || intento >= intentosMaximos) {
        throw new ErrorErp(`El ERP respondió ${respuesta.status}.`, respuesta.status, reintentable);
      }
      const pedido = Number(respuesta.headers.get("retry-after"));
      const espera =
        respuesta.status === 429 && Number.isFinite(pedido) && pedido > 0
          ? Math.min(pedido * 1000, ESPERA_MAXIMA_429_MS)
          : (ESPERA_ENTRE_INTENTOS_MS[intento - 1] ?? 30_000);
      await esperar(espera);
    }
  }

  return {
    async pagina(cursor) {
      const consulta = new URLSearchParams({ limite: String(limite) });
      if (cursor !== null) consulta.set("cursor", cursor);
      const cuerpo = await solicitar(`/v1/catalogo/instantanea?${consulta}`, { method: "GET" });
      const pagina = paginaInstantanea.safeParse(cuerpo);
      if (!pagina.success) {
        throw new ErrorErp("La instantánea del ERP no cumple el contrato.", 200, false);
      }
      return pagina.data;
    },

    async informar(informe) {
      const cuerpo = await solicitar("/v1/reconciliacion", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(solicitudReconciliacion.parse(informe)),
      });
      const respuesta = respuestaReconciliacion.safeParse(cuerpo);
      if (!respuesta.success) {
        throw new ErrorErp("La respuesta del informe no cumple el contrato.", 200, false);
      }
      return respuesta.data;
    },

    async consultarDisponibilidad(solicitud) {
      return solicitarNegocio(
        "/v1/disponibilidad",
        solicitudDisponibilidad.parse(solicitud),
        respuestaDisponibilidad,
      );
    },

    async cotizarEnvio(solicitud) {
      return solicitarNegocio(
        "/v1/envio/cotizacion",
        solicitudCotizacionEnvio.parse(solicitud),
        respuestaCotizacionEnvio,
      );
    },

    async localesDeRecojo() {
      const cuerpo = await solicitar("/v1/locales", { method: "GET" });
      const respuesta = respuestaLocales.safeParse(cuerpo);
      if (!respuesta.success) {
        throw new ErrorErp("Los locales del ERP no cumplen el contrato.", 200, false);
      }
      return respuesta.data.locales;
    },

    async crearPedido(solicitud, claveIdempotencia) {
      return solicitarNegocio(
        "/v1/pedidos",
        solicitudPedido.parse(solicitud),
        respuestaPedidoCreado,
        {
          cabeceras: { "idempotency-key": Uuid.parse(claveIdempotencia) },
          // El ERP dice con certeza que no lo creó (una tienda desactivada responde así): tratarlo
          // como falla pediría repetir para siempre la misma solicitud.
          formatoEsNegocio: true,
        },
      );
    },

    async cancelarPedido(pedidoId, motivo) {
      return solicitarNegocio(
        `/v1/pedidos/${NumeroPedidoWeb.parse(pedidoId)}/cancelar`,
        solicitudCancelacion.parse({ motivo }),
        respuestaCancelacion,
      );
    },

    async pedirFormularioPago(pedidoId) {
      return solicitarNegocio(
        `/v1/pedidos/${NumeroPedidoWeb.parse(pedidoId)}/pago`,
        undefined,
        respuestaFormularioPago,
      );
    },

    async confirmarPago(pedidoId, respuesta) {
      return solicitarNegocio(
        `/v1/pedidos/${NumeroPedidoWeb.parse(pedidoId)}/pago/confirmar`,
        solicitudConfirmarPago.parse(respuesta),
        respuestaConfirmarPago,
      );
    },

    async consultarPedido(pedidoId) {
      const numero = NumeroPedidoWeb.parse(pedidoId);
      const estado = respuestaEstadoPedido.safeParse(
        await solicitar(`/v1/pedidos/${numero}`, { method: "GET" }),
      );
      if (!estado.success || estado.data.numero !== numero) {
        throw new ErrorErp("El estado del pedido no cumple el contrato.", 200, false);
      }
      return estado.data;
    },

    async pedirCodigoDeCompras(solicitud) {
      return solicitarNegocio(
        "/v1/clientes/verificacion",
        solicitudVerificacion.parse(solicitud),
        respuestaVerificacion,
        { intentosMaximos: 1 },
      );
    },

    async confirmarCodigoDeCompras(clienteWebId, codigo) {
      return solicitarNegocio(
        "/v1/clientes/verificacion/confirmar",
        solicitudConfirmarVerificacion.parse({ cliente_web_id: clienteWebId, codigo }),
        respuestaConfirmarVerificacion,
        { intentosMaximos: 1 },
      );
    },

    async comprasDeCliente(clienteWebId, cursor) {
      const consulta = cursor === null ? "" : `?${new URLSearchParams({ cursor })}`;
      let cuerpo: unknown;
      try {
        cuerpo = await solicitar(`/v1/clientes/${Uuid.parse(clienteWebId)}/compras${consulta}`, {
          method: "GET",
        });
      } catch (error) {
        if (error instanceof ErrorErp && error.estado === 404) return null;
        throw error;
      }
      const pagina = respuestaComprasCliente.safeParse(cuerpo);
      if (!pagina.success) {
        throw new ErrorErp("Las compras del ERP no cumplen el contrato.", 200, false);
      }
      return pagina.data;
    },

    async desvincularCompras(clienteWebId) {
      const cuerpo = await solicitar(`/v1/clientes/${Uuid.parse(clienteWebId)}/vinculo`, {
        method: "DELETE",
      });
      if (!respuestaDesvinculo.safeParse(cuerpo).success) {
        throw new ErrorErp("La respuesta del ERP no cumple el contrato.", 200, false);
      }
    },

    async puntosDeCliente(clienteWebId) {
      let cuerpo: unknown;
      try {
        cuerpo = await solicitar(`/v1/clientes/${Uuid.parse(clienteWebId)}/puntos`, {
          method: "GET",
        });
      } catch (error) {
        if (error instanceof ErrorErp && error.estado === 404) return null;
        throw error;
      }
      const puntos = respuestaPuntosCliente.safeParse(cuerpo);
      if (!puntos.success) {
        throw new ErrorErp("Los puntos del ERP no cumplen el contrato.", 200, false);
      }
      return puntos.data;
    },

    async inscribirEnPuntos(clienteWebId, terminosVersion) {
      return solicitarNegocio(
        `/v1/clientes/${Uuid.parse(clienteWebId)}/puntos/inscripcion`,
        solicitudInscripcionPuntos.parse({
          acepta_terminos: true,
          terminos_version: terminosVersion,
        }),
        respuestaInscripcionPuntos,
      );
    },

    async pedirCodigoDeCanje(pedidoId, clienteWebId, puntos) {
      return solicitarNegocio(
        `/v1/pedidos/${NumeroPedidoWeb.parse(pedidoId)}/puntos`,
        solicitudCanjePuntos.parse({ cliente_web_id: clienteWebId, puntos }),
        respuestaCanjePuntos,
        { intentosMaximos: 1 },
      );
    },

    async confirmarCodigoDeCanje(pedidoId, clienteWebId, codigo) {
      return solicitarNegocio(
        `/v1/pedidos/${NumeroPedidoWeb.parse(pedidoId)}/puntos/confirmar`,
        solicitudConfirmarCanjePuntos.parse({ cliente_web_id: clienteWebId, codigo }),
        respuestaConfirmarCanjePuntos,
        { intentosMaximos: 1 },
      );
    },

    async quitarCanje(pedidoId, clienteWebId) {
      const consulta = consultaQuitarCanjePuntos.parse({ cliente_web_id: clienteWebId });
      return solicitarNegocio(
        `/v1/pedidos/${NumeroPedidoWeb.parse(pedidoId)}/puntos?${new URLSearchParams(consulta)}`,
        undefined,
        respuestaQuitarCanjePuntos,
        { metodo: "DELETE" },
      );
    },
  };
}
