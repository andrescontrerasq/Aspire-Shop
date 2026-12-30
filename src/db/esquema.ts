import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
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

// Copia local del catálogo del ERP (ADR 0003, spec tienda.md sección 4). Se llena SOLO desde los
// eventos firmados; la tienda nunca decide un dato del catálogo (regla de oro 2). Sin costos ni
// cantidades (regla de oro 4): solo el nivel de disponibilidad.

export const categorias = pgTable("categorias", {
  id: uuid("id").primaryKey(),
  nombre: text("nombre").notNull(),
  padreId: uuid("padre_id"),
  orden: integer("orden").notNull(),
  activo: boolean("activo").notNull(),
  actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
});

export const marcas = pgTable("marcas", {
  id: uuid("id").primaryKey(),
  nombre: text("nombre").notNull(),
  activo: boolean("activo").notNull(),
  actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
});

// El deporte llega dentro del evento `producto` (id y nombre); no tiene evento propio.
export const deportes = pgTable("deportes", {
  id: uuid("id").primaryKey(),
  nombre: text("nombre").notNull(),
  actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
});

export const productos = pgTable(
  "productos",
  {
    id: uuid("id").primaryKey(),
    codigo: text("codigo").notNull().unique(),
    nombre: text("nombre").notNull(),
    descripcion: text("descripcion"),
    subcategoriaId: uuid("subcategoria_id").notNull(),
    marcaId: uuid("marca_id"),
    grupoTallas: text("grupo_tallas"),
    publicado: boolean("publicado").notNull(),
    publico: text("publico").notNull(),
    publicadoDesde: timestamp("publicado_desde", { withTimezone: true }),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabla) => [
    check(
      "productos_publico_valido",
      sql`${tabla.publico} in ('hombre', 'mujer', 'nino', 'nina', 'unisex')`,
    ),
  ],
);

export const productoDeportes = pgTable(
  "producto_deportes",
  {
    productoId: uuid("producto_id")
      .notNull()
      .references(() => productos.id, { onDelete: "cascade" }),
    deporteId: uuid("deporte_id")
      .notNull()
      .references(() => deportes.id),
  },
  (tabla) => [primaryKey({ columns: [tabla.productoId, tabla.deporteId] })],
);

// Un SKU que sale de la lista del producto se marca inactivo, no se borra: un carrito puede
// tenerlo todavía.
export const skus = pgTable("skus", {
  id: uuid("id").primaryKey(),
  productoId: uuid("producto_id")
    .notNull()
    .references(() => productos.id, { onDelete: "cascade" }),
  codigo: text("codigo").notNull().unique(),
  tallaNombre: text("talla_nombre"),
  tallaOrden: integer("talla_orden"),
  colorId: uuid("color_id"),
  colorNombre: text("color_nombre"),
  colorHex: text("color_hex"),
  activo: boolean("activo").notNull(),
});

// Una foto principal por producto y color; `color_id` nulo es la foto del producto sin color (un
// balón). Dos nulos chocan entre sí (`nulls not distinct`): un producto sin color tiene una sola.
export const fotosPrincipales = pgTable(
  "fotos_principales",
  {
    productoId: uuid("producto_id")
      .notNull()
      .references(() => productos.id, { onDelete: "cascade" }),
    colorId: uuid("color_id"),
    fotoId: uuid("foto_id").notNull(),
    hash: text("hash").notNull(),
    ancho: integer("ancho").notNull(),
    alto: integer("alto").notNull(),
  },
  (tabla) => [
    unique("fotos_principales_producto_color")
      .on(tabla.productoId, tabla.colorId)
      .nullsNotDistinct(),
  ],
);

// Precio y disponibilidad van por SKU y SIN clave foránea: el evento puede llegar antes que el
// `producto` (el orden de llegada no importa, spec 4.4) y se unen al leer.
export const preciosSku = pgTable("precios_sku", {
  skuId: uuid("sku_id").primaryKey(),
  precio: numeric("precio", { precision: 14, scale: 2 }).notNull(),
  // Solo si el ERP lo publicó y es mayor que el precio (precio tachado real, INDECOPI).
  precioAnterior: numeric("precio_anterior", { precision: 14, scale: 2 }),
  actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
});

export const disponibilidadSku = pgTable(
  "disponibilidad_sku",
  {
    skuId: uuid("sku_id").primaryKey(),
    nivel: text("nivel").notNull(),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabla) => [
    check(
      "disponibilidad_sku_nivel_valido",
      sql`${tabla.nivel} in ('disponible', 'ultimas', 'agotado')`,
    ),
  ],
);

// Corridas de la reconciliación nocturna (spec tienda.md, sección 8): cuántas diferencias corrigió
// por tipo y si el ERP recibió el informe. Solo conteos: ni ids ni datos.
export const reconciliaciones = pgTable(
  "reconciliaciones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** El día en Lima de la corrida. */
    fecha: date("fecha", { mode: "string" }).notNull(),
    corrioEn: timestamp("corrio_en", { withTimezone: true }).notNull(),
    terminadoEn: timestamp("terminado_en", { withTimezone: true }).notNull(),
    diferencias: jsonb("diferencias").$type<Record<string, number>>().notNull(),
    informe: text("informe").notNull(),
  },
  (tabla) => [
    check(
      "reconciliaciones_informe_valido",
      sql`${tabla.informe} in ('registrado', 'ya_registrado', 'no_informado')`,
    ),
  ],
);

// Cuentas de clientes (ADR 0007, W4). Las claves de las propiedades (`emailVerified`, `userId`…) son
// las que Better Auth espera; los nombres de tablas y columnas en la base van en español. Las
// contraseñas viven solo como hash en `cuentasAcceso.password`; nunca se guardan ni se registran
// en claro. Los datos personales de la cliente (direcciones, consentimientos) van en tablas aparte.
// Los id son UUID v7 que genera PostgreSQL (como en el ERP): Better Auth se configura sin generar id
// (`advanced.database.generateId: false`). El id de la cliente viaja al ERP como `cliente_web_id`,
// que el contrato valida como UUID.

/** Clave primaria UUID v7 (nativa en PostgreSQL 18), generada por la base. */
const idUuidV7 = () =>
  uuid("id")
    .primaryKey()
    .default(sql`uuidv7()`);

export const clientesWeb = pgTable("clientes_web", {
  id: idUuidV7(),
  name: text("nombre").notNull(),
  email: text("correo").notNull().unique(),
  emailVerified: boolean("correo_verificado").notNull().default(false),
  image: text("imagen"),
  createdAt: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
});

export const sesionesWeb = pgTable(
  "sesiones_web",
  {
    id: idUuidV7(),
    expiresAt: timestamp("expira_en", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text("ip"),
    userAgent: text("agente"),
    userId: uuid("cliente_id")
      .notNull()
      .references(() => clientesWeb.id, { onDelete: "cascade" }),
  },
  (tabla) => [index("sesiones_web_cliente_idx").on(tabla.userId)],
);

export const cuentasAcceso = pgTable(
  "cuentas_acceso",
  {
    id: idUuidV7(),
    accountId: text("cuenta_id").notNull(),
    providerId: text("proveedor").notNull(),
    userId: uuid("cliente_id")
      .notNull()
      .references(() => clientesWeb.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expira_en", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expira_en", { withTimezone: true }),
    scope: text("alcance"),
    password: text("clave_hash"),
    createdAt: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabla) => [index("cuentas_acceso_cliente_idx").on(tabla.userId)],
);

// Enlaces de verificación de correo y de recuperación de contraseña (un solo uso, vida corta).
export const verificaciones = pgTable(
  "verificaciones",
  {
    id: idUuidV7(),
    identifier: text("identificador").notNull(),
    value: text("valor").notNull(),
    expiresAt: timestamp("expira_en", { withTimezone: true }).notNull(),
    createdAt: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabla) => [index("verificaciones_identificador_idx").on(tabla.identifier)],
);

// Contadores del límite de intentos de Better Auth (ADR 0004: límites en login y registro).
export const limitesAuth = pgTable("limites_auth", {
  id: idUuidV7(),
  key: text("clave").notNull().unique(),
  count: integer("conteo").notNull(),
  lastRequest: bigint("ultima_solicitud", { mode: "number" }).notNull(),
});

// Consentimientos de la cuenta (Ley 29733, ADR 0007). Solo se agregan filas: un cambio es una fila
// nueva con su fecha y la versión del texto; la vigente es la más reciente por finalidad.
export const consentimientos = pgTable(
  "consentimientos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clienteId: uuid("cliente_id")
      .notNull()
      .references(() => clientesWeb.id, { onDelete: "cascade" }),
    finalidad: text("finalidad").notNull(),
    otorgado: boolean("otorgado").notNull(),
    versionTexto: text("version_texto").notNull(),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabla) => [
    index("consentimientos_cliente_idx").on(tabla.clienteId, tabla.finalidad, tabla.creadoEn),
    check(
      "consentimientos_finalidad_valida",
      sql`${tabla.finalidad} in ('privacidad', 'contacto_comercial')`,
    ),
  ],
);

// Direcciones de entrega de la cuenta (W4, entrega 4). Siempre se leen y escriben con el id de la
// cliente que sale de la sesión; nunca con un id que venga del formulario. Como máximo una
// predeterminada por cliente, garantizado por el índice parcial.
export const direcciones = pgTable(
  "direcciones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clienteId: uuid("cliente_id")
      .notNull()
      .references(() => clientesWeb.id, { onDelete: "cascade" }),
    destinatario: text("destinatario").notNull(),
    linea: text("linea").notNull(),
    referencia: text("referencia"),
    distrito: text("distrito").notNull(),
    provincia: text("provincia").notNull(),
    departamento: text("departamento").notNull(),
    // Distrito según el INEI. Nulo solo en las direcciones anteriores a la W5: la clienta lo elige.
    ubigeo: text("ubigeo"),
    telefono: text("telefono").notNull(),
    predeterminada: boolean("predeterminada").notNull().default(false),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabla) => [
    index("direcciones_cliente_idx").on(tabla.clienteId),
    uniqueIndex("direcciones_una_predeterminada_idx")
      .on(tabla.clienteId)
      .where(sql`${tabla.predeterminada}`),
    check("direcciones_ubigeo_valido", sql`${tabla.ubigeo} ~ '^[0-9]{6}$'`),
  ],
);

// Productos favoritos de la cuenta: solo el código, sin precio ni talla. `orden` crece con cada alta y
// da «el más reciente primero». Se borran en cascada con la cuenta.
export const favoritos = pgTable(
  "favoritos",
  {
    clienteId: uuid("cliente_id")
      .notNull()
      .references(() => clientesWeb.id, { onDelete: "cascade" }),
    codigo: text("codigo").notNull(),
    orden: bigint("orden", { mode: "bigint" }).notNull().generatedAlwaysAsIdentity(),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabla) => [
    primaryKey({ columns: [tabla.clienteId, tabla.codigo] }),
    check("favoritos_codigo_valido", sql`char_length(${tabla.codigo}) between 1 and 80`),
  ],
);

// Documento de la cliente (DNI o RUC), que se pide al comprar o desde el perfil. No es único: el
// DNI no es un secreto y una restricción permitiría reservarlo a nombre de otra persona. La
// vinculación con las compras de tienda física exige verificar la identidad (W8).
export const perfilesCliente = pgTable(
  "perfiles_cliente",
  {
    clienteId: uuid("cliente_id")
      .primaryKey()
      .references(() => clientesWeb.id, { onDelete: "cascade" }),
    tipoDocumento: text("tipo_documento").notNull(),
    numeroDocumento: text("numero_documento").notNull(),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabla) => [check("perfiles_cliente_tipo_valido", sql`${tabla.tipoDocumento} in ('dni', 'ruc')`)],
);

// Fotos que ya están en el almacén de la tienda (ADR 0008). La llena el sincronizador al guardar o
// al comprobar que el archivo existe. Las páginas solo muestran una foto si está aquí: sin esto, una
// foto anunciada por un evento pero aún no descargada saldría como una imagen rota.
export const fotosEnTienda = pgTable(
  "fotos_en_tienda",
  {
    fotoId: uuid("foto_id").notNull(),
    hash: text("hash").notNull(),
    descargadaEn: timestamp("descargada_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabla) => [primaryKey({ columns: [tabla.fotoId, tabla.hash] })],
);

// Pedidos web de la cuenta (W5; pedido-web.md). El pedido vive en el ERP: aquí solo lo necesario
// para no duplicarlo y para pagarlo o cancelarlo. Sin documento, dirección ni montos (Ley 29733).
// `pedido_tienda_id` y la clave de idempotencia se deciden antes de llamar al ERP.
export const pedidosWeb = pgTable(
  "pedidos_web",
  {
    pedidoTiendaId: uuid("pedido_tienda_id")
      .primaryKey()
      .default(sql`uuidv7()`),
    clienteId: uuid("cliente_id")
      .notNull()
      .references(() => clientesWeb.id, { onDelete: "cascade" }),
    claveIdempotencia: uuid("clave_idempotencia").notNull(),
    // SHA-256 de la solicitud mientras no hay pedido: la misma solicitud repite la clave. Sale de
    // datos personales: `pedido_anonimizado` la borra (src/pedidos/anonimizar.ts).
    huellaSolicitud: text("huella_solicitud"),
    // La fecha que viajó con esa clave; el reintento la repite para mandar el mismo cuerpo.
    consentimientoEn: timestamp("consentimiento_en", { withTimezone: true }).notNull(),
    numero: text("numero").unique(),
    estado: text("estado").notNull().default("por_enviar"),
    venceEn: timestamp("vence_en", { withTimezone: true }),
    // La tienda donde se recoge, solo si el ERP confirmó este pedido. Nulo: despacho, o no se sabe.
    localRecojoId: uuid("local_recojo_id"),
    // Cuándo el ERP recibió un pago aprobado que aún confirma. Nada más del pago se guarda aquí.
    pagoEnviadoEn: timestamp("pago_enviado_en", { withTimezone: true }),
    // Canje de puntos. Desde que se abre un pago, el monto del formulario ya no puede cambiar.
    pagoAbiertoEn: timestamp("pago_abierto_en", { withTimezone: true }),
    // Mientras corre un cambio de puntos no se abre un pago (y al revés). Vence solo.
    canjeTurnoHasta: timestamp("canje_turno_hasta", { withTimezone: true }),
    // Copia de lo que dijo el ERP al reservar los puntos, para mostrarlo al recargar.
    canjePuntos: integer("canje_puntos"),
    canjeMonto: numeric("canje_monto", { precision: 14, scale: 2 }),
    canjeTotal: numeric("canje_total", { precision: 14, scale: 2 }),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabla) => [
    index("pedidos_web_cliente_idx").on(tabla.clienteId),
    // Una cuenta tiene como máximo un pedido abierto.
    uniqueIndex("pedidos_web_un_abierto_idx")
      .on(tabla.clienteId)
      .where(sql`${tabla.estado} in ('por_enviar', 'esperando_pago')`),
    check(
      "pedidos_web_estado_valido",
      sql`${tabla.estado} in ('por_enviar', 'esperando_pago', 'pagado', 'despachado', 'vencido', 'cancelado')`,
    ),
    check(
      "pedidos_web_canje_completo",
      sql`num_nonnulls(${tabla.canjePuntos}, ${tabla.canjeMonto}, ${tabla.canjeTotal}) in (0, 3)`,
    ),
    check(
      "pedidos_web_creado_completo",
      sql`${tabla.estado} = 'por_enviar' or (${tabla.numero} is not null and ${tabla.venceEn} is not null)`,
    ),
  ],
);
