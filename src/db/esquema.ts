import { bigint, check, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// Eventos del ERP ya procesados (CLAUDE.md, regla 7): el id evita procesar dos veces la misma
// entrega, aunque lleguen a la vez. La versión sale de una secuencia de PostgreSQL del ERP y
// viaja como texto, por eso es bigint.
export const eventosProcesados = pgTable(
  "eventos_procesados",
  {
    id: uuid("id").primaryKey(),
    tipo: text("tipo").notNull(),
    entidadId: uuid("entidad_id").notNull(),
    version: bigint("version", { mode: "bigint" }).notNull(),
    procesadoEn: timestamp("procesado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabla) => [check("eventos_procesados_version_positiva", sql`${tabla.version} > 0`)],
);

// Última versión aplicada por (tipo, entidad): un evento con versión menor o igual se ignora
// (spec 4.4), así no importa el orden de llegada.
export const versionesEntidad = pgTable(
  "versiones_entidad",
  {
    tipo: text("tipo").notNull(),
    entidadId: uuid("entidad_id").notNull(),
    version: bigint("version", { mode: "bigint" }).notNull(),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabla) => [
    primaryKey({ columns: [tabla.tipo, tabla.entidadId] }),
    check("versiones_entidad_version_positiva", sql`${tabla.version} > 0`),
  ],
);

// Eventos que no pasaron el esquema (422). Solo las rutas de los campos inválidos: nunca los
// valores, que podrían ser datos personales o costos.
export const eventosRechazados = pgTable("eventos_rechazados", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventoId: text("evento_id"),
  tipo: text("tipo"),
  rutas: text("rutas").array().notNull(),
  recibidoEn: timestamp("recibido_en", { withTimezone: true }).notNull().defaultNow(),
});
