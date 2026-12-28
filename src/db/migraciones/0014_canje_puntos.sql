ALTER TABLE "pedidos_web" ADD COLUMN "pago_abierto_en" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "pedidos_web" ADD COLUMN "canje_turno_hasta" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "pedidos_web" ADD COLUMN "canje_puntos" integer;--> statement-breakpoint
ALTER TABLE "pedidos_web" ADD COLUMN "canje_monto" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "pedidos_web" ADD COLUMN "canje_total" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "pedidos_web" ADD CONSTRAINT "pedidos_web_canje_completo" CHECK (num_nonnulls("pedidos_web"."canje_puntos", "pedidos_web"."canje_monto", "pedidos_web"."canje_total") in (0, 3));