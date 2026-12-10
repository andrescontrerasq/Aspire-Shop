// Estado de los formularios de cuenta entre el servidor y el cliente. Aparte de las acciones porque
// un archivo "use server" solo puede exportar funciones.

export type EstadoCuenta = {
  /** Mensaje por campo; vacío si todo está bien. */
  errores: Record<string, string>;
  /** Mensaje general (credenciales incorrectas, demasiados intentos…). */
  general: string | null;
  /** Aviso de éxito que se muestra en la misma pantalla (por ejemplo, «revisa tu correo»). */
  exito: string | null;
  /** Lo que la persona ya escribió, sin contraseñas. */
  valores: Record<string, string>;
};

export const ESTADO_CUENTA_INICIAL: EstadoCuenta = {
  errores: {},
  general: null,
  exito: null,
  valores: {},
};
