-- Ids de las cuentas de la tienda a UUID v7 (como el ERP): el id de la cliente viaja al ERP como
-- `cliente_web_id`, que el contrato valida como UUID. Conserva las filas: un id que ya es UUID se
-- convierte tal cual; uno que no lo es (los que generaba Better Auth) recibe un uuidv7 nuevo y se
-- propaga a las tablas hijas antes de cambiar el tipo. Las claves foráneas se quitan y se vuelven a
-- crear iguales (ON DELETE cascade).
ALTER TABLE "sesiones_web" DROP CONSTRAINT "sesiones_web_cliente_id_clientes_web_id_fk";--> statement-breakpoint
ALTER TABLE "cuentas_acceso" DROP CONSTRAINT "cuentas_acceso_cliente_id_clientes_web_id_fk";--> statement-breakpoint
ALTER TABLE "consentimientos" DROP CONSTRAINT "consentimientos_cliente_id_clientes_web_id_fk";--> statement-breakpoint
ALTER TABLE "direcciones" DROP CONSTRAINT "direcciones_cliente_id_clientes_web_id_fk";--> statement-breakpoint
ALTER TABLE "perfiles_cliente" DROP CONSTRAINT "perfiles_cliente_cliente_id_clientes_web_id_fk";--> statement-breakpoint
CREATE TEMP TABLE "ids_cliente_nuevos" ON COMMIT DROP AS
  SELECT "id" AS "viejo", uuidv7()::text AS "nuevo"
  FROM "clientes_web"
  WHERE "id" !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';--> statement-breakpoint
UPDATE "sesiones_web" SET "cliente_id" = m."nuevo" FROM "ids_cliente_nuevos" m WHERE "sesiones_web"."cliente_id" = m."viejo";--> statement-breakpoint
UPDATE "cuentas_acceso" SET "cliente_id" = m."nuevo" FROM "ids_cliente_nuevos" m WHERE "cuentas_acceso"."cliente_id" = m."viejo";--> statement-breakpoint
-- En el acceso con contraseña, `cuenta_id` es el id de la cliente.
UPDATE "cuentas_acceso" SET "cuenta_id" = m."nuevo" FROM "ids_cliente_nuevos" m WHERE "cuentas_acceso"."proveedor" = 'credential' AND "cuentas_acceso"."cuenta_id" = m."viejo";--> statement-breakpoint
UPDATE "consentimientos" SET "cliente_id" = m."nuevo" FROM "ids_cliente_nuevos" m WHERE "consentimientos"."cliente_id" = m."viejo";--> statement-breakpoint
UPDATE "direcciones" SET "cliente_id" = m."nuevo" FROM "ids_cliente_nuevos" m WHERE "direcciones"."cliente_id" = m."viejo";--> statement-breakpoint
UPDATE "perfiles_cliente" SET "cliente_id" = m."nuevo" FROM "ids_cliente_nuevos" m WHERE "perfiles_cliente"."cliente_id" = m."viejo";--> statement-breakpoint
-- Un enlace de recuperación pendiente guarda el id de la cliente en `valor`.
UPDATE "verificaciones" SET "valor" = m."nuevo" FROM "ids_cliente_nuevos" m WHERE "verificaciones"."valor" = m."viejo";--> statement-breakpoint
UPDATE "clientes_web" SET "id" = m."nuevo" FROM "ids_cliente_nuevos" m WHERE "clientes_web"."id" = m."viejo";--> statement-breakpoint
ALTER TABLE "clientes_web" ALTER COLUMN "id" SET DATA TYPE uuid USING "id"::uuid;--> statement-breakpoint
ALTER TABLE "clientes_web" ALTER COLUMN "id" SET DEFAULT uuidv7();--> statement-breakpoint
ALTER TABLE "sesiones_web" ALTER COLUMN "cliente_id" SET DATA TYPE uuid USING "cliente_id"::uuid;--> statement-breakpoint
ALTER TABLE "cuentas_acceso" ALTER COLUMN "cliente_id" SET DATA TYPE uuid USING "cliente_id"::uuid;--> statement-breakpoint
ALTER TABLE "consentimientos" ALTER COLUMN "cliente_id" SET DATA TYPE uuid USING "cliente_id"::uuid;--> statement-breakpoint
ALTER TABLE "direcciones" ALTER COLUMN "cliente_id" SET DATA TYPE uuid USING "cliente_id"::uuid;--> statement-breakpoint
ALTER TABLE "perfiles_cliente" ALTER COLUMN "cliente_id" SET DATA TYPE uuid USING "cliente_id"::uuid;--> statement-breakpoint
-- Sesiones, accesos, enlaces y contadores: nadie los referencia por id; uno que no es UUID recibe uno nuevo.
ALTER TABLE "sesiones_web" ALTER COLUMN "id" SET DATA TYPE uuid USING (CASE WHEN "id" ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN "id"::uuid ELSE uuidv7() END);--> statement-breakpoint
ALTER TABLE "sesiones_web" ALTER COLUMN "id" SET DEFAULT uuidv7();--> statement-breakpoint
ALTER TABLE "cuentas_acceso" ALTER COLUMN "id" SET DATA TYPE uuid USING (CASE WHEN "id" ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN "id"::uuid ELSE uuidv7() END);--> statement-breakpoint
ALTER TABLE "cuentas_acceso" ALTER COLUMN "id" SET DEFAULT uuidv7();--> statement-breakpoint
ALTER TABLE "verificaciones" ALTER COLUMN "id" SET DATA TYPE uuid USING (CASE WHEN "id" ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN "id"::uuid ELSE uuidv7() END);--> statement-breakpoint
ALTER TABLE "verificaciones" ALTER COLUMN "id" SET DEFAULT uuidv7();--> statement-breakpoint
ALTER TABLE "limites_auth" ALTER COLUMN "id" SET DATA TYPE uuid USING (CASE WHEN "id" ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN "id"::uuid ELSE uuidv7() END);--> statement-breakpoint
ALTER TABLE "limites_auth" ALTER COLUMN "id" SET DEFAULT uuidv7();--> statement-breakpoint
ALTER TABLE "sesiones_web" ADD CONSTRAINT "sesiones_web_cliente_id_clientes_web_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes_web"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_acceso" ADD CONSTRAINT "cuentas_acceso_cliente_id_clientes_web_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes_web"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consentimientos" ADD CONSTRAINT "consentimientos_cliente_id_clientes_web_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes_web"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "direcciones" ADD CONSTRAINT "direcciones_cliente_id_clientes_web_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes_web"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "perfiles_cliente" ADD CONSTRAINT "perfiles_cliente_cliente_id_clientes_web_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes_web"("id") ON DELETE cascade ON UPDATE no action;
