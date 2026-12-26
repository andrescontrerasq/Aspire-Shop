ALTER TABLE "direcciones" ADD COLUMN "ubigeo" text;--> statement-breakpoint
ALTER TABLE "direcciones" ADD CONSTRAINT "direcciones_ubigeo_valido" CHECK ("direcciones"."ubigeo" ~ '^[0-9]{6}$');