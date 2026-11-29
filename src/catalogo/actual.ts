import { cache } from "react";
import { baseDeDatos } from "@/db/servidor";
import { leerCatalogo } from "./repositorio";

/**
 * El catálogo de esta solicitud: se lee una vez aunque varios componentes lo pidan. Cada solicitud
 * consulta la base; si hiciera falta, se agrega caché de datos con la ADR 0006.
 */
export const catalogoActual = cache(() => leerCatalogo(baseDeDatos()));
