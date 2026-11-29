import { sql } from "drizzle-orm";
import type { BaseDeDatos } from "@/db/cliente";
import { reclamos } from "@/db/esquema";
import type { DatosReclamo } from "./esquema";
import { anioEnLima, formatearNumeroReclamo } from "./numero";

// Guarda un reclamo y devuelve su número. El correlativo sale de la secuencia de PostgreSQL: dos
// envíos simultáneos nunca comparten número. Un fallo al insertar deja un hueco, nunca un repetido.
export async function registrarReclamo(
  db: BaseDeDatos,
  datos: DatosReclamo,
  ahora: Date = new Date(),
): Promise<{ numero: string }> {
  const filas = await db.execute<{ n: string }>(
    sql`select nextval(pg_get_serial_sequence('reclamos', 'correlativo'))::text as n`,
  );
  const correlativo = Number(filas[0]?.n);
  const numero = formatearNumeroReclamo(anioEnLima(ahora), correlativo);
  await db.insert(reclamos).values({
    correlativo,
    numero,
    tipoDocumento: datos.tipoDocumento,
    numeroDocumento: datos.numeroDocumento,
    nombre: datos.nombre,
    domicilio: datos.domicilio,
    telefono: datos.telefono,
    correo: datos.correo,
    esMenor: datos.esMenor,
    nombreApoderado: datos.nombreApoderado,
    tipoBien: datos.tipoBien,
    descripcionBien: datos.descripcionBien,
    numeroPedido: datos.numeroPedido,
    montoReclamado: datos.montoReclamado?.aTexto() ?? null,
    tipo: datos.tipo,
    detalle: datos.detalle,
    pedidoConsumidor: datos.pedidoConsumidor,
    consentimientoEn: ahora,
    creadoEn: ahora,
  });
  return { numero };
}
