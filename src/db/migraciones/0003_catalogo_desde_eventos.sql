CREATE TABLE "categorias" (
	"id" uuid PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"padre_id" uuid,
	"orden" integer NOT NULL,
	"activo" boolean NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "deportes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "disponibilidad_sku" (
	"sku_id" uuid PRIMARY KEY NOT NULL,
	"nivel" text NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "disponibilidad_sku_nivel_valido" CHECK ("disponibilidad_sku"."nivel" in ('disponible', 'ultimas', 'agotado'))
);
--> statement-breakpoint
CREATE TABLE "fotos_principales" (
	"producto_id" uuid NOT NULL,
	"color_id" uuid NOT NULL,
	"foto_id" uuid NOT NULL,
	"hash" text NOT NULL,
	"ancho" integer NOT NULL,
	"alto" integer NOT NULL,
	CONSTRAINT "fotos_principales_producto_id_color_id_pk" PRIMARY KEY("producto_id","color_id")
);
--> statement-breakpoint
CREATE TABLE "marcas" (
	"id" uuid PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"activo" boolean NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "precios_sku" (
	"sku_id" uuid PRIMARY KEY NOT NULL,
	"precio" numeric(14, 2) NOT NULL,
	"precio_anterior" numeric(14, 2),
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "producto_deportes" (
	"producto_id" uuid NOT NULL,
	"deporte_id" uuid NOT NULL,
	CONSTRAINT "producto_deportes_producto_id_deporte_id_pk" PRIMARY KEY("producto_id","deporte_id")
);
--> statement-breakpoint
CREATE TABLE "productos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"codigo" text NOT NULL,
	"nombre" text NOT NULL,
	"descripcion" text,
	"subcategoria_id" uuid NOT NULL,
	"marca_id" uuid,
	"grupo_tallas" text,
	"publicado" boolean NOT NULL,
	"publico" text NOT NULL,
	"publicado_desde" timestamp with time zone,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "productos_codigo_unique" UNIQUE("codigo"),
	CONSTRAINT "productos_publico_valido" CHECK ("productos"."publico" in ('hombre', 'mujer', 'nino', 'nina', 'unisex'))
);
--> statement-breakpoint
CREATE TABLE "skus" (
	"id" uuid PRIMARY KEY NOT NULL,
	"producto_id" uuid NOT NULL,
	"codigo" text NOT NULL,
	"talla_nombre" text,
	"talla_orden" integer,
	"color_id" uuid,
	"color_nombre" text,
	"color_hex" text,
	"activo" boolean NOT NULL,
	CONSTRAINT "skus_codigo_unique" UNIQUE("codigo")
);
--> statement-breakpoint
ALTER TABLE "fotos_principales" ADD CONSTRAINT "fotos_principales_producto_id_productos_id_fk" FOREIGN KEY ("producto_id") REFERENCES "public"."productos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producto_deportes" ADD CONSTRAINT "producto_deportes_producto_id_productos_id_fk" FOREIGN KEY ("producto_id") REFERENCES "public"."productos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producto_deportes" ADD CONSTRAINT "producto_deportes_deporte_id_deportes_id_fk" FOREIGN KEY ("deporte_id") REFERENCES "public"."deportes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skus" ADD CONSTRAINT "skus_producto_id_productos_id_fk" FOREIGN KEY ("producto_id") REFERENCES "public"."productos"("id") ON DELETE cascade ON UPDATE no action;