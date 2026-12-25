CREATE TABLE "pedidos_web" (
	"pedido_tienda_id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"cliente_id" uuid NOT NULL,
	"clave_idempotencia" uuid NOT NULL,
	"huella_solicitud" text,
	"consentimiento_en" timestamp with time zone NOT NULL,
	"numero" text,
	"estado" text DEFAULT 'por_enviar' NOT NULL,
	"vence_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pedidos_web_numero_unique" UNIQUE("numero"),
	CONSTRAINT "pedidos_web_estado_valido" CHECK ("pedidos_web"."estado" in ('por_enviar', 'esperando_pago', 'pagado', 'despachado', 'vencido', 'cancelado')),
	CONSTRAINT "pedidos_web_creado_completo" CHECK ("pedidos_web"."estado" = 'por_enviar' or ("pedidos_web"."numero" is not null and "pedidos_web"."vence_en" is not null))
);
--> statement-breakpoint
ALTER TABLE "pedidos_web" ADD CONSTRAINT "pedidos_web_cliente_id_clientes_web_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes_web"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pedidos_web_cliente_idx" ON "pedidos_web" USING btree ("cliente_id");--> statement-breakpoint
CREATE UNIQUE INDEX "pedidos_web_un_abierto_idx" ON "pedidos_web" USING btree ("cliente_id") WHERE "pedidos_web"."estado" in ('por_enviar', 'esperando_pago');