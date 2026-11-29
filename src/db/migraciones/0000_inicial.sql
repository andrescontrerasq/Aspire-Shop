CREATE TABLE "eventos_procesados" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tipo" text NOT NULL,
	"version" integer NOT NULL,
	"procesado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "eventos_procesados_version_positiva" CHECK ("eventos_procesados"."version" > 0)
);
