import { z } from "zod";

// Variables de entorno validadas al arrancar (ADR 0004). Los mensajes de error nombran la
// variable pero nunca su valor: puede ser un secreto.

const esquema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z
      .string()
      .refine((valor) => /^postgres(ql)?:\/\//.test(valor), "debe ser una URL de PostgreSQL"),
    SITE_URL: z.url(),
    // Solo la tienda publicada se indexa; staging y local nunca (aunque corran en producción).
    SITE_INDEXABLE: z
      .enum(["true", "false"])
      .default("false")
      .transform((valor) => valor === "true"),
  })
  .superRefine((entorno, ctx) => {
    // Zod puede llegar aquí con SITE_URL inválida; new URL() lanzaría un error con el valor.
    if (!URL.canParse(entorno.SITE_URL)) return;
    const url = new URL(entorno.SITE_URL);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (entorno.NODE_ENV === "production" && url.protocol !== "https:" && !local) {
      ctx.addIssue({
        code: "custom",
        path: ["SITE_URL"],
        message: "debe usar https en producción",
      });
    }
  });

export type Entorno = z.infer<typeof esquema>;

export function leerEntorno(fuente: Record<string, string | undefined>): Entorno {
  const resultado = esquema.safeParse(fuente);
  if (!resultado.success) {
    const variables = [...new Set(resultado.error.issues.map((i) => i.path.join(".")))];
    throw new Error(`Variables de entorno inválidas: ${variables.join(", ")}`);
  }
  return resultado.data;
}
