import { z } from "zod";

// Formularios y parámetros de «Mis puntos». Los términos los escribe el ERP: aquí solo viaja la
// versión que se mostró, y el ERP rechaza una que ya no sea la vigente.

export const esquemaInscripcion = z.object({
  version: z.string().min(1).max(40),
  acepta: z.literal("on"),
});

const marca = z
  .literal("1")
  .transform(() => true)
  .catch(false);

/** Parámetros de `/cuenta/puntos`. Uno mal formado se ignora. */
export const esquemaParametros = z.object({ listo: marca, terminos: marca });

/** El mínimo, el múltiplo, el saldo y el tope los revisa el ERP. */
export const esquemaPuntosACanjear = z.object({
  puntos: z
    .string()
    .trim()
    .regex(/^\d{1,7}$/)
    .transform(Number)
    .pipe(z.number().int().positive()),
});
