import { z } from "zod";
import { errorDeContrasena } from "./contrasena";

// Formularios de registro e ingreso. Al registrarse solo se piden los datos necesarios (Ley 29733):
// el documento y la dirección llegan después, al comprar o desde el perfil.

const correo = z.string().trim().toLowerCase().pipe(z.email("Escribe un correo válido.").max(120));

const casilla = z
  .string()
  .optional()
  .transform((v) => v === "on");

export const esquemaRegistro = z
  .object({
    nombre: z.string().trim().min(2).max(120),
    correo,
    contrasena: z.string(),
    aceptaPrivacidad: z.literal("on", {
      error: "Debes aceptar la política de privacidad para crear tu cuenta.",
    }),
    aceptaContacto: casilla,
  })
  .superRefine((d, ctx) => {
    const mensaje = errorDeContrasena(d.contrasena, { correo: d.correo, nombre: d.nombre });
    if (mensaje) ctx.addIssue({ code: "custom", path: ["contrasena"], message: mensaje });
  });

export const esquemaIngreso = z.object({
  correo,
  contrasena: z.string().min(1).max(128),
});

export type DatosRegistro = z.infer<typeof esquemaRegistro>;
