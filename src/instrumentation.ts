import type { Instrumentation } from "next";

/** Antes de atender la primera visita. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { protegerRegistro } = await import("@/monitoreo/registro");
  protegerRegistro(console);
}

// Next llama aquí cuando una página, una acción o una ruta falla sin que nadie lo resuelva.
export const onRequestError: Instrumentation.onRequestError = async (
  error,
  _solicitud,
  contexto,
) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { avisarError } = await import("@/monitoreo/servidor");
  // `routePath` es la ruta sin valores; la dirección visitada puede llevar datos y no se envía.
  await avisarError(error, contexto.routePath);
};
