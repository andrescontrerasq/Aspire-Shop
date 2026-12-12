CREATE TABLE "fotos_en_tienda" (
	"foto_id" uuid NOT NULL,
	"hash" text NOT NULL,
	"descargada_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fotos_en_tienda_foto_id_hash_pk" PRIMARY KEY("foto_id","hash")
);
