import { cache } from "react";
import { baseDeDatos } from "@/db/servidor";
import type { Catalogo } from "./catalogo";
import { crearMemoria, type Memoria } from "./memoria";
import { leerCatalogo } from "./repositorio";

// El catálogo vive en memoria de este proceso (ADR 0009). La reconciliación y `fotos:sincronizar`
// corren en otro proceso y no pueden avisar: sus cambios se ven al vencer la copia.

/** También es lo que tarda en verse un cambio hecho por otro proceso. */
const VIGENCIA_MS = 60_000;

// Next puede cargar este módulo más de una vez (las páginas y `/api/eventos` van en paquetes
// distintos): la copia se guarda en `globalThis` para que quien la invalida y quien la lee usen la misma.
const CLAVE = Symbol.for("aspire-shop.catalogo");
const global = globalThis as { [CLAVE]?: Memoria<Catalogo> };

const memoria = (global[CLAVE] ??= crearMemoria({
  leer: () => leerCatalogo(baseDeDatos()),
  vigenciaMs: VIGENCIA_MS,
  esperaMs: 1_000,
  reintentoMs: 5_000,
  // Solo el nombre: el mensaje puede traer la dirección de la base.
  alFallar: (error) =>
    console.error("[catalogo] no se pudo leer:", error instanceof Error ? error.name : "error"),
}));

/** El catálogo de esta solicitud: el mismo aunque varios componentes lo pidan. */
export const catalogoActual = cache(() => memoria.obtener());

/** Llegó un cambio del ERP o una foto: la próxima visita lee la base. */
export const catalogoCambio = (): void => memoria.invalidar();
