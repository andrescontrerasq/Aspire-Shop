import { ESTADO_CUENTA_INICIAL, type EstadoCuenta } from "@/cuentas/estado";

// Aparte de las acciones porque un archivo "use server" solo puede exportar funciones.

export type EstadoPedirCodigo = EstadoCuenta & {
  /** Correo enmascarado al que se envió el código, o null. */
  enviadoA: string | null;
};

export const ESTADO_PEDIR_INICIAL: EstadoPedirCodigo = { ...ESTADO_CUENTA_INICIAL, enviadoA: null };
