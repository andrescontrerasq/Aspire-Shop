import { sql, type SQL } from "drizzle-orm";
import type { Evento } from "../../contratos/esquemas";
import { aplicarEvento } from "@/catalogo/aplicar";
import type { BaseDeDatos } from "@/db/cliente";
import { eventosProcesados, reconciliaciones, versionesEntidad } from "@/db/esquema";
import type { ClienteReconciliacion, RespuestaInforme } from "./cliente-erp";
import {
  clave,
  diferenciasInformadas,
  fechaEnLima,
  porAplicar,
  sinDiferencias,
  type Diferencias,
  type TipoEntidad,
} from "./comparar";

// Reconciliación nocturna (spec tienda.md, sección 8): pide la instantánea del ERP, aplica lo que
// falta o está atrasado, oculta lo que el ERP ya no publica e informa los conteos al ERP
// (sección 8.1). Nunca gana la copia de la tienda.

export class ErrorReconciliacion extends Error {
  override readonly name = "ErrorReconciliacion";
}

export type ResultadoReconciliacion = {
  fecha: string;
  corrioEn: Date;
  /** Entidades que trajo la instantánea. */
  entidadesErp: number;
  diferencias: Diferencias;
  informe: RespuestaInforme["estado"];
};

/** Tope de páginas: con 500 por página alcanza para 2,5 millones de entidades. */
const MAXIMO_PAGINAS = 5_000;
const TROZO = 500;

/**
 * Aplica un item de la instantánea solo si sigue siendo más nuevo que lo que la tienda tiene en
 * ese momento (un evento en vivo pudo llegar mientras tanto). No pasa por el control de `id` del
 * receptor: si algo se ocultó y el ERP lo vuelve a publicar con la misma versión, debe volver.
 */
async function aplicarDesdeInstantanea(db: BaseDeDatos, item: Evento): Promise<boolean> {
  const version = BigInt(item.version);
  return db.transaction(async (tx) => {
    const vigente = await tx
      .insert(versionesEntidad)
      .values({ tipo: item.tipo, entidadId: item.entidad_id, version })
      .onConflictDoUpdate({
        target: [versionesEntidad.tipo, versionesEntidad.entidadId],
        set: { version, actualizadoEn: sql`now()` },
        setWhere: sql`${versionesEntidad.version} < excluded.version`,
      })
      .returning({ tipo: versionesEntidad.tipo });
    if (vigente.length === 0) return false;

    // Si después llega el mismo evento por el canal normal, el receptor lo trata como duplicado.
    await tx
      .insert(eventosProcesados)
      .values({ id: item.id, tipo: item.tipo, entidadId: item.entidad_id, version })
      .onConflictDoNothing({ target: eventosProcesados.id });
    await aplicarEvento(tx, item);
    return true;
  });
}

type Ocultable = {
  tipo: Extract<TipoEntidad, "producto" | "categoria" | "marca" | "precio" | "disponibilidad">;
  tabla: string;
  columnaId: string;
  /** Filas que hoy se muestran. */
  visible: SQL;
  /** Cómo se oculta: `null` borra la fila (precio y disponibilidad van por SKU, sin historia). */
  ocultar: SQL | null;
};

const OCULTABLES: Ocultable[] = [
  {
    tipo: "producto",
    tabla: "productos",
    columnaId: "id",
    visible: sql.raw("publicado"),
    ocultar: sql.raw("publicado = false, actualizado_en = now()"),
  },
  {
    tipo: "categoria",
    tabla: "categorias",
    columnaId: "id",
    visible: sql.raw("activo"),
    ocultar: sql.raw("activo = false, actualizado_en = now()"),
  },
  {
    tipo: "marca",
    tabla: "marcas",
    columnaId: "id",
    visible: sql.raw("activo"),
    ocultar: sql.raw("activo = false, actualizado_en = now()"),
  },
  {
    tipo: "precio",
    tabla: "precios_sku",
    columnaId: "sku_id",
    visible: sql.raw("true"),
    ocultar: null,
  },
  {
    tipo: "disponibilidad",
    tabla: "disponibilidad_sku",
    columnaId: "sku_id",
    visible: sql.raw("true"),
    ocultar: null,
  },
];

/**
 * Oculta lo que la tienda muestra y el ERP ya no publica. Solo toca entidades cuya versión local
 * no pasa de la más alta de la instantánea: lo que llegó en vivo después es más nuevo que la
 * instantánea y no se toca. Al ocultar se olvida la versión, para aceptar la próxima publicación.
 */
async function ocultarLoQueFalta(
  db: BaseDeDatos,
  vistas: ReadonlySet<string>,
  versionMaxima: bigint,
  diferencias: Diferencias,
): Promise<void> {
  const maxima = versionMaxima.toString();
  for (const o of OCULTABLES) {
    const tabla = sql.identifier(o.tabla);
    const id = sql.identifier(o.columnaId);
    const sinVersionNueva = sql`not exists (
      select 1 from versiones_entidad v
      where v.tipo = ${o.tipo} and v.entidad_id = ${tabla}.${id} and v.version > ${maxima}::bigint
    )`;
    const candidatas = await db.execute<{ id: string }>(
      sql`select ${id}::text as id from ${tabla} where ${o.visible} and ${sinVersionNueva}`,
    );
    const faltan = [...candidatas].map((f) => f.id).filter((x) => !vistas.has(clave(o.tipo, x)));

    for (let i = 0; i < faltan.length; i += TROZO) {
      const lista = sql.join(
        faltan.slice(i, i + TROZO).map((x) => sql`${x}::uuid`),
        sql`, `,
      );
      const filtro = sql`${id} in (${lista}) and ${o.visible} and ${sinVersionNueva}`;
      const ocultadas = await db.transaction(async (tx) => {
        const filas = await tx.execute<{ id: string }>(
          o.ocultar === null
            ? sql`delete from ${tabla} where ${filtro} returning ${id}::text as id`
            : sql`update ${tabla} set ${o.ocultar} where ${filtro} returning ${id}::text as id`,
        );
        const ids = [...filas].map((f) => f.id);
        if (ids.length > 0) {
          await tx.execute(
            sql`delete from versiones_entidad where tipo = ${o.tipo} and entidad_id in (${sql.join(
              ids.map((x) => sql`${x}::uuid`),
              sql`, `,
            )})`,
          );
        }
        return ids.length;
      });
      diferencias[o.tipo] += ocultadas;
    }
  }
}

export async function reconciliar(
  db: BaseDeDatos,
  erp: ClienteReconciliacion,
  opciones: { ahora?: () => Date } = {},
): Promise<ResultadoReconciliacion> {
  const ahora = opciones.ahora ?? (() => new Date());
  const corrioEn = ahora();
  const diferencias = sinDiferencias();

  const versiones = new Map<string, bigint>();
  for (const v of await db.select().from(versionesEntidad)) {
    versiones.set(clave(v.tipo as TipoEntidad, v.entidadId), v.version);
  }

  // 1) Recorrer la instantánea completa, aplicando por página.
  const vistas = new Set<string>();
  let versionMaxima = 0n;
  let cursor: string | null = null;
  for (let paginas = 0; ; paginas++) {
    if (paginas >= MAXIMO_PAGINAS) {
      throw new ErrorReconciliacion("La instantánea no terminó: demasiadas páginas.");
    }
    const pagina = await erp.pagina(cursor);
    for (const item of pagina.items) {
      vistas.add(clave(item.tipo, item.entidad_id));
      const version = BigInt(item.version);
      if (version > versionMaxima) versionMaxima = version;
    }
    for (const item of porAplicar(pagina.items, versiones)) {
      if (await aplicarDesdeInstantanea(db, item)) diferencias[item.tipo] += 1;
      versiones.set(clave(item.tipo, item.entidad_id), BigInt(item.version));
    }
    if (pagina.siguiente === null) break;
    if (pagina.siguiente === cursor) {
      throw new ErrorReconciliacion("La instantánea repitió el mismo cursor.");
    }
    cursor = pagina.siguiente;
  }

  // 2) Ocultar lo que el ERP ya no publica. Una instantánea vacía con productos a la vista es casi
  // seguro un error de configuración (otra base, otro token): no se vacía la tienda por eso.
  if (vistas.size === 0) {
    const [hay] = await db.execute(sql`select 1 from productos where publicado limit 1`);
    if (hay) {
      throw new ErrorReconciliacion("La instantánea del ERP llegó vacía; no se ocultó nada.");
    }
  }
  await ocultarLoQueFalta(db, vistas, versionMaxima, diferencias);

  // 3) Informar al ERP (solo conteos) y registrar la corrida aquí.
  const fecha = fechaEnLima(corrioEn);
  const registrar = (informe: "registrado" | "ya_registrado" | "no_informado") =>
    db.insert(reconciliaciones).values({
      fecha,
      corrioEn,
      terminadoEn: ahora(),
      diferencias,
      informe,
    });

  let respuesta: RespuestaInforme;
  try {
    respuesta = await erp.informar({
      fecha,
      corrio_en: corrioEn.toISOString(),
      diferencias: diferenciasInformadas(diferencias),
    });
  } catch (error) {
    await registrar("no_informado");
    throw error;
  }
  await registrar(respuesta.estado);

  return { fecha, corrioEn, entidadesErp: vistas.size, diferencias, informe: respuesta.estado };
}
