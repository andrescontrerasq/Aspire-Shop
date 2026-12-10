CREATE TABLE "consentimientos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cliente_id" text NOT NULL,
	"finalidad" text NOT NULL,
	"otorgado" boolean NOT NULL,
	"version_texto" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "consentimientos_finalidad_valida" CHECK ("consentimientos"."finalidad" in ('privacidad', 'contacto_comercial'))
);
--> statement-breakpoint
ALTER TABLE "consentimientos" ADD CONSTRAINT "consentimientos_cliente_id_clientes_web_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes_web"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "consentimientos_cliente_idx" ON "consentimientos" USING btree ("cliente_id","finalidad","creado_en");