CREATE TABLE "favoritos" (
	"cliente_id" uuid NOT NULL,
	"codigo" text NOT NULL,
	"orden" bigint GENERATED ALWAYS AS IDENTITY (sequence name "favoritos_orden_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "favoritos_cliente_id_codigo_pk" PRIMARY KEY("cliente_id","codigo"),
	CONSTRAINT "favoritos_codigo_valido" CHECK (char_length("favoritos"."codigo") between 1 and 80)
);
--> statement-breakpoint
ALTER TABLE "favoritos" ADD CONSTRAINT "favoritos_cliente_id_clientes_web_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes_web"("id") ON DELETE cascade ON UPDATE no action;