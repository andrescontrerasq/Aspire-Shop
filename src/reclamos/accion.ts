"use server";

import { redirect } from "next/navigation";
import { entorno } from "@/config/servidor";
import { crearConexion, TIEMPO_MAXIMO_CONSULTA_MS } from "@/db/cliente";
import { esquemaReclamo } from "./esquema";
import type { EstadoReclamo } from "./estado";
import { registrarReclamo } from "./registrar";

// Acción del formulario del Libro de Reclamaciones. Es un formulario: funciona sin JavaScript y
// Next comprueba que la solicitud viene del mismo origen. El límite por IP se aplica en el proxy.
// Nunca se registra en logs lo que escribió la persona: son datos personales (Ley 29733).

let conexion: ReturnType<typeof crearConexion> | undefined;
function baseDeDatos() {
  conexion ??= crearConexion(entorno.DATABASE_URL, {
    maxConexiones: 3,
    tiempoMaximoMs: TIEMPO_MAXIMO_CONSULTA_MS,
  });
  return conexion.db;
}

// Campos cuyo mensaje propio sirve tal cual; el resto usa uno genérico (los de Zod vienen en inglés).
const MENSAJE_PROPIO = new Set([
  "consentimiento",
  "numeroDocumento",
  "nombreApoderado",
  "montoReclamado",
  "telefono",
]);

const CAMPOS = [
  "tipoDocumento",
  "numeroDocumento",
  "nombre",
  "domicilio",
  "telefono",
  "correo",
  "esMenor",
  "nombreApoderado",
  "tipoBien",
  "descripcionBien",
  "numeroPedido",
  "montoReclamado",
  "tipo",
  "detalle",
  "pedidoConsumidor",
] as const;

export async function enviarReclamo(
  _anterior: EstadoReclamo,
  formData: FormData,
): Promise<EstadoReclamo> {
  const crudo = Object.fromEntries(formData);
  const valores: Record<string, string> = {};
  for (const campo of CAMPOS) {
    const valor = crudo[campo];
    if (typeof valor === "string") valores[campo] = valor;
  }

  const entrada = esquemaReclamo.safeParse(crudo);
  if (!entrada.success) {
    const errores: Record<string, string> = {};
    for (const problema of entrada.error.issues) {
      const campo = String(problema.path[0] ?? "general");
      if (errores[campo]) continue;
      errores[campo] = MENSAJE_PROPIO.has(campo)
        ? problema.message
        : problema.code === "too_big"
          ? "Es demasiado largo."
          : problema.code === "too_small"
            ? "Es demasiado corto o está vacío."
            : "Revisa este campo.";
    }
    return { errores, general: null, valores };
  }

  let numero: string;
  try {
    ({ numero } = await registrarReclamo(baseDeDatos(), entrada.data));
  } catch (error) {
    // Solo el tipo de error: el mensaje podría traer datos del formulario.
    console.error("No se pudo guardar un reclamo:", error instanceof Error ? error.name : "error");
    return {
      errores: {},
      general: "No pudimos registrar tu reclamo. Inténtalo de nuevo en unos minutos.",
      valores,
    };
  }
  redirect(`/libro-de-reclamaciones/constancia?numero=${encodeURIComponent(numero)}`);
}
