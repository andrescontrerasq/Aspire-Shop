import { entorno } from "@/config/servidor";
import { baseDeDatos } from "@/db/servidor";
import { crearAuth, type Auth } from "./auth";
import { configurarCuentas } from "./configuracion";

// Better Auth del proceso, creado al primer uso. Solo se importa desde código del servidor. Si las
// cuentas no están configuradas (ADR 0007), `cuentasDisponibles()` es falso y el resto de la tienda
// sigue funcionando.

type Estado = { auth: Auth } | { error: string };
let estado: Estado | undefined;

function iniciar(): Estado {
  try {
    return { auth: crearAuth(configurarCuentas(entorno), baseDeDatos()) };
  } catch (error) {
    // El mensaje de `configurarCuentas` nombra variables, nunca valores.
    const mensaje = error instanceof Error ? error.message : "Error de configuración";
    console.error(`[cuentas] ${mensaje}`);
    return { error: mensaje };
  }
}

export function cuentasDisponibles(): boolean {
  estado ??= iniciar();
  return "auth" in estado;
}

export function obtenerAuth(): Auth {
  estado ??= iniciar();
  if (!("auth" in estado)) throw new Error("Las cuentas no están habilitadas");
  return estado.auth;
}
