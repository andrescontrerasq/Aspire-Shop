// Estado del formulario del Libro de Reclamaciones entre el servidor y el cliente. Aparte de la
// acción porque un archivo "use server" solo puede exportar funciones.

export type EstadoReclamo = {
  /** Mensaje por campo; vacío si todo está bien. */
  errores: Record<string, string>;
  /** Mensaje general (por ejemplo, un fallo al guardar). */
  general: string | null;
  /** Lo que la persona ya escribió, para no hacerla repetirlo. Nunca incluye la aceptación. */
  valores: Record<string, string>;
};

export const ESTADO_INICIAL: EstadoReclamo = { errores: {}, general: null, valores: {} };
