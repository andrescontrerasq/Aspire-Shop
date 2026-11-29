import { check, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// Eventos del ERP ya procesados (CLAUDE.md, regla 7): el id evita procesar dos veces la misma
// entrega, aunque lleguen a la vez. La versión sirve para descartar cambios fuera de orden.
export const eventosProcesados = pgTable(
  "eventos_procesados",
  {
    id: uuid("id").primaryKey(),
    tipo: text("tipo").notNull(),
    version: integer("version").notNull(),
    procesadoEn: timestamp("procesado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabla) => [check("eventos_procesados_version_positiva", sql`${tabla.version} > 0`)],
);
