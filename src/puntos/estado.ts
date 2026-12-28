import { ESTADO_CUENTA_INICIAL, type EstadoCuenta } from "@/cuentas/estado";

// Aparte de las acciones porque un archivo "use server" solo puede exportar funciones.

export type EstadoPedirCanje = EstadoCuenta & {
  /** El código que se envió, o null. */
  enviado: { correo: string; puntos: number; descuento: string } | null;
};

export const ESTADO_PEDIR_CANJE_INICIAL: EstadoPedirCanje = {
  ...ESTADO_CUENTA_INICIAL,
  enviado: null,
};
