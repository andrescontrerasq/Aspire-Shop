import { leerEntorno } from "@/config/entorno";
import { crearConexion } from "@/db/cliente";
import { crearClienteErp } from "./cliente-erp";
import { total } from "./comparar";
import { reconciliar } from "./reconciliar";

// `pnpm reconciliar`: la reconciliación nocturna (spec tienda.md, sección 8). En el servidor la
// lanza un cron a las 03:00 de Lima (docs/guias/reconciliacion.md). El registro lleva solo conteos:
// nunca el token, la URL ni datos de las entidades.

try {
  process.loadEnvFile(".env");
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}

const entorno = leerEntorno(process.env);
if (entorno.ERP_API_URL === undefined || entorno.ERP_API_TOKEN === undefined) {
  console.error("Faltan ERP_API_URL o ERP_API_TOKEN: no se puede reconciliar.");
  process.exit(1);
}

const { db, cerrar } = crearConexion(entorno.DATABASE_URL, { maxConexiones: 2 });
const erp = crearClienteErp({ url: entorno.ERP_API_URL, token: entorno.ERP_API_TOKEN });

try {
  const r = await reconciliar(db, erp);
  console.log(
    JSON.stringify({
      reconciliacion: "ok",
      fecha: r.fecha,
      entidades_erp: r.entidadesErp,
      diferencias: total(r.diferencias),
      por_tipo: r.diferencias,
      informe: r.informe,
    }),
  );
} catch (error) {
  // Solo el tipo y el mensaje propio (sin token ni URL); el ERP avisará «no corrió» a las 06:00.
  const nombre = error instanceof Error ? error.name : "Error";
  const mensaje =
    error instanceof Error && (nombre === "ErrorErp" || nombre === "ErrorReconciliacion")
      ? error.message
      : "error inesperado";
  console.error(JSON.stringify({ reconciliacion: "fallo", error: nombre, mensaje }));
  process.exitCode = 1;
} finally {
  await cerrar();
}
