-- La tabla nunca recibió eventos reales (aún no había receptor): se vacía para poder exigir entidad_id.
TRUNCATE TABLE "eventos_procesados";--> statement-breakpoint
CREATE TABLE "eventos_rechazados" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"evento_id" text,
	"tipo" text,
	"rutas" text[] NOT NULL,
	"recibido_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "versiones_entidad" (
	"tipo" text NOT NULL,
	"entidad_id" uuid NOT NULL,
	"version" bigint NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "versiones_entidad_tipo_entidad_id_pk" PRIMARY KEY("tipo","entidad_id"),
	CONSTRAINT "versiones_entidad_version_positiva" CHECK ("versiones_entidad"."version" > 0)
);
--> statement-breakpoint
ALTER TABLE "eventos_procesados" ALTER COLUMN "version" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "eventos_procesados" ADD COLUMN "entidad_id" uuid NOT NULL;