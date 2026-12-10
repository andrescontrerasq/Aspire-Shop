CREATE TABLE "reconciliaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fecha" date NOT NULL,
	"corrio_en" timestamp with time zone NOT NULL,
	"terminado_en" timestamp with time zone NOT NULL,
	"diferencias" jsonb NOT NULL,
	"informe" text NOT NULL,
	CONSTRAINT "reconciliaciones_informe_valido" CHECK ("reconciliaciones"."informe" in ('registrado', 'ya_registrado', 'no_informado'))
);
