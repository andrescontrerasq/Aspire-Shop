import { leerEntorno } from "@/config/entorno";
import { crearConexion } from "@/db/cliente";
import { crearAlmacenDeCarpeta } from "./almacen";
import { descargarFoto } from "./cliente-fotos";
import { sincronizarFotos } from "./sincronizar";

// `pnpm fotos:sincronizar`: baja las fotos que faltan (carga inicial o reparación). La reconciliación
// nocturna también lo hace. El registro lleva solo conteos: nunca ids, el token ni la URL.

try {
  process.loadEnvFile(".env");
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}

const entorno = leerEntorno(process.env);
if (entorno.ERP_API_URL === undefined || entorno.ERP_API_TOKEN === undefined) {
  console.error("Faltan ERP_API_URL o ERP_API_TOKEN: no se pueden descargar fotos.");
  process.exit(1);
}
const url = entorno.ERP_API_URL;
const token = entorno.ERP_API_TOKEN;

const { db, cerrar } = crearConexion(entorno.DATABASE_URL, { maxConexiones: 2 });
try {
  const r = await sincronizarFotos({
    db,
    almacen: crearAlmacenDeCarpeta(entorno.FOTOS_CARPETA ?? "./.datos/fotos"),
    descargar: (fotoId) => descargarFoto({ url, token }, fotoId),
  });
  console.log(JSON.stringify({ fotos: "ok", ...r }));
  if (r.fallidas > 0) process.exitCode = 1;
} catch (error) {
  console.error(
    JSON.stringify({ fotos: "fallo", error: error instanceof Error ? error.name : "Error" }),
  );
  process.exitCode = 1;
} finally {
  await cerrar();
}
