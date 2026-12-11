CREATE TABLE "direcciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cliente_id" text NOT NULL,
	"destinatario" text NOT NULL,
	"linea" text NOT NULL,
	"referencia" text,
	"distrito" text NOT NULL,
	"provincia" text NOT NULL,
	"departamento" text NOT NULL,
	"telefono" text NOT NULL,
	"predeterminada" boolean DEFAULT false NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "perfiles_cliente" (
	"cliente_id" text PRIMARY KEY NOT NULL,
	"tipo_documento" text NOT NULL,
	"numero_documento" text NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "perfiles_cliente_tipo_valido" CHECK ("perfiles_cliente"."tipo_documento" in ('dni', 'ruc'))
);
--> statement-breakpoint
ALTER TABLE "direcciones" ADD CONSTRAINT "direcciones_cliente_id_clientes_web_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes_web"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "perfiles_cliente" ADD CONSTRAINT "perfiles_cliente_cliente_id_clientes_web_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes_web"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "direcciones_cliente_idx" ON "direcciones" USING btree ("cliente_id");--> statement-breakpoint
CREATE UNIQUE INDEX "direcciones_una_predeterminada_idx" ON "direcciones" USING btree ("cliente_id") WHERE "direcciones"."predeterminada";