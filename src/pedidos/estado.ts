// Estado de los formularios del pedido. Aparte de las acciones: un archivo "use server" solo puede
// exportar funciones.

export type EstadoPedido = {
  errores: Record<string, string>;
  general: string | null;
  /** Lo que la persona escribió, para no perderlo. Nunca se registra. */
  valores: Record<string, string>;
};

export const ESTADO_PEDIDO_INICIAL: EstadoPedido = { errores: {}, general: null, valores: {} };
