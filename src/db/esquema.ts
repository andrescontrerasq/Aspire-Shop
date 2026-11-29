import {
  bigint,
  boolean,
  check,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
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

// Libro de Reclamaciones virtual. Datos personales (Ley 29733): solo lo que pide el formato de
// INDECOPI, con el momento del consentimiento. `correlativo` es único y nunca se reutiliza.
export const reclamos = pgTable("reclamos", {
  id: uuid("id").primaryKey().defaultRandom(),
  correlativo: bigint("correlativo", { mode: "number" }).generatedByDefaultAsIdentity().notNull(),
  numero: text("numero").notNull().unique(),
  tipoDocumento: text("tipo_documento").notNull(),
  numeroDocumento: text("numero_documento").notNull(),
  nombre: text("nombre").notNull(),
  domicilio: text("domicilio").notNull(),
  telefono: text("telefono"),
  correo: text("correo").notNull(),
  esMenor: boolean("es_menor").notNull().default(false),
  nombreApoderado: text("nombre_apoderado"),
  tipoBien: text("tipo_bien").notNull(),
  descripcionBien: text("descripcion_bien").notNull(),
  numeroPedido: text("numero_pedido"),
  montoReclamado: numeric("monto_reclamado", { precision: 14, scale: 2 }),
  tipo: text("tipo").notNull(),
  detalle: text("detalle").notNull(),
  pedidoConsumidor: text("pedido_consumidor").notNull(),
  consentimientoEn: timestamp("consentimiento_en", { withTimezone: true }).notNull(),
  estado: text("estado").notNull().default("recibido"),
  creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
});
