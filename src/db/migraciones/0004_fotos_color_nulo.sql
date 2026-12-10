ALTER TABLE "fotos_principales" DROP CONSTRAINT "fotos_principales_producto_id_color_id_pk";--> statement-breakpoint
ALTER TABLE "fotos_principales" ALTER COLUMN "color_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "fotos_principales" ADD CONSTRAINT "fotos_principales_producto_color" UNIQUE NULLS NOT DISTINCT("producto_id","color_id");