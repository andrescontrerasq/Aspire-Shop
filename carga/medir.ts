import { spawn } from "node:child_process";
import path from "node:path";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { sembrarCatalogoDeEjemplo } from "@/catalogo/sembrar";
import { crearConexion } from "@/db/cliente";

// `pnpm medir:carga` (docs/guias/fallos-y-carga.md): 40 visitas a la vez sobre 300 productos. Falla si
// el 95 % de las páginas no sale en menos de 1 segundo. Usa una base propia, `<base>_carga`, en el
// servidor de DATABASE_URL. No va en la CI: el tiempo depende de la máquina.

const VISITAS = 40;
const PRODUCTOS = 300;
const CALENTAR_MS = 5_000;
const MEDIR_MS = 40_000;
const META_MS = 1_000;
const PUERTO = 3260;
const SITIO = `http://localhost:${String(PUERTO)}`;
const RUTAS = [
  "/",
  "/productos",
  "/productos?pagina=5",
  "/mujer?talla=M",
  "/deportes/running",
  "/producto/EJ-ZAP-001",
  "/buscar?q=zapatilla",
  "/carrito",
];

const original = process.env.DATABASE_URL;
if (!original) throw new Error("Falta DATABASE_URL (la base local de desarrollo o de pruebas)");
const url = new URL(original);
if (!["localhost", "127.0.0.1"].includes(url.hostname)) {
  throw new Error("La medición solo se corre contra un PostgreSQL local");
}
const nombre = `${url.pathname.slice(1)}_carga`;
url.pathname = `/${nombre}`;

async function prepararBase() {
  const servidor = crearConexion(original!, { maxConexiones: 1 });
  try {
    const existe = await servidor.db.execute(
      sql`select 1 from pg_database where datname = ${nombre}`,
    );
    if (existe.length === 0) {
      await servidor.db.execute(sql`create database ${sql.identifier(nombre)}`);
    }
  } finally {
    await servidor.cerrar();
  }

  const { db, cerrar } = crearConexion(url.href, { maxConexiones: 1 });
  try {
    await migrate(db, { migrationsFolder: path.resolve("src/db/migraciones") });
    await sembrarCatalogoDeEjemplo(db);
    // Copias de los productos de ejemplo, con sus variantes, hasta llegar a 300.
    await db.execute(sql`
      create temp table copias as
      select p.id as origen, gen_random_uuid() as id, n
      from (select *, row_number() over (order by codigo) as orden, count(*) over () as total
            from productos) p
      cross join generate_series(1, ${PRODUCTOS}::int) n
      where p.total * n + p.orden <= ${PRODUCTOS}::int`);
    await db.execute(sql`
      insert into productos (id, codigo, nombre, descripcion, subcategoria_id, grupo_tallas,
                             publicado, publico, publicado_desde)
      select c.id, p.codigo || '-' || c.n, p.nombre || ' ' || c.n, p.descripcion, p.subcategoria_id,
             p.grupo_tallas, true, p.publico, p.publicado_desde
      from copias c join productos p on p.id = c.origen`);
    await db.execute(sql`
      insert into producto_deportes (producto_id, deporte_id)
      select c.id, d.deporte_id from copias c join producto_deportes d on d.producto_id = c.origen`);
    await db.execute(sql`
      insert into skus (id, producto_id, codigo, talla_nombre, talla_orden, color_id, color_nombre,
                        color_hex, activo)
      select gen_random_uuid(), c.id, s.codigo || '-' || c.n, s.talla_nombre, s.talla_orden,
             s.color_id, s.color_nombre, s.color_hex, true
      from copias c join skus s on s.producto_id = c.origen`);
    await db.execute(sql`
      insert into precios_sku (sku_id, precio) select id, 50 + abs(hashtext(codigo)) % 300 from skus`);
    await db.execute(sql`
      insert into disponibilidad_sku (sku_id, nivel) select id, 'disponible' from skus
      on conflict do nothing`);
    const [total] = await db.execute<{ productos: number; skus: number }>(sql`
      select (select count(*)::int from productos) productos, (select count(*)::int from skus) skus`);
    console.log(
      `Base ${nombre}: ${String(total?.productos)} productos, ${String(total?.skus)} SKU`,
    );
  } finally {
    await cerrar();
  }
}

type Muestra = { ruta: string; ms: number; bien: boolean };

/** Visita páginas sin parar hasta la hora dada; cada visitante, con su propia IP. */
async function visitar(numero: number, hasta: number, anotar: (m: Muestra) => void) {
  for (let i = numero; Date.now() < hasta; i++) {
    const ruta = RUTAS[i % RUTAS.length]!;
    const inicio = performance.now();
    let bien = false;
    try {
      const respuesta = await fetch(SITIO + ruta, {
        // Una IP distinta por visita: aquí se mide la página, no el límite de búsquedas.
        headers: {
          "x-forwarded-for": `10.${String(numero)}.${String((i >> 8) % 256)}.${String(i % 256)}`,
        },
      });
      await respuesta.arrayBuffer();
      bien = respuesta.status === 200;
    } catch {
      // Cuenta como falla.
    }
    anotar({ ruta, ms: performance.now() - inicio, bien });
  }
}

const percentil = (ms: number[], p: number) =>
  ms.toSorted((a, b) => a - b)[Math.min(ms.length - 1, Math.floor(ms.length * p))] ?? 0;

await prepararBase();
const servidor = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "--port", String(PUERTO)],
  {
    stdio: ["ignore", "ignore", "inherit"],
    env: {
      ...process.env,
      DATABASE_URL: url.href,
      SITE_URL: SITIO,
      SITE_INDEXABLE: "false",
      ERP_API_URL: "",
      ERP_API_TOKEN: "",
      BUSQUEDA_LIMITE_GLOBAL_POR_MINUTO: "1000000",
      AUTH_SECRETO: "medicion-secreto-de-prueba-solo-para-este-servidor-0000",
      CORREO_PROVEEDOR: "resend",
      RESEND_API_KEY: "re_clave_falsa_de_medicion",
      CORREO_REMITENTE: "Aspire <no-responder@example.com>",
    },
  },
);
try {
  const limite = Date.now() + 30_000;
  while (
    !(await fetch(`${SITIO}/productos`).then(
      (r) => r.ok,
      () => false,
    ))
  ) {
    if (Date.now() > limite) throw new Error("La tienda no arrancó");
    await new Promise((r) => setTimeout(r, 300));
  }
  const todos = Array.from({ length: VISITAS }, (_, i) => i);
  await Promise.all(todos.map((n) => visitar(n, Date.now() + CALENTAR_MS, () => {})));

  const muestras: Muestra[] = [];
  const inicio = Date.now();
  await Promise.all(todos.map((n) => visitar(n, inicio + MEDIR_MS, (m) => muestras.push(m))));
  const segundos = (Date.now() - inicio) / 1000;

  const fila = (titulo: string, grupo: Muestra[]) => {
    const ms = grupo.map((m) => m.ms);
    return {
      página: titulo,
      visitas: grupo.length,
      "mediana (ms)": Math.round(percentil(ms, 0.5)),
      "95 % (ms)": Math.round(percentil(ms, 0.95)),
      fallas: grupo.filter((m) => !m.bien).length,
    };
  };
  const total = fila("todas", muestras);
  console.table([
    ...RUTAS.map((r) =>
      fila(
        r,
        muestras.filter((m) => m.ruta === r),
      ),
    ),
    total,
  ]);
  console.log(`${(muestras.length / segundos).toFixed(0)} páginas por segundo`);
  const cumple = total.fallas === 0 && total["95 % (ms)"] < META_MS;
  console.log(cumple ? "Cumple la meta" : `No cumple: 95 % en menos de ${String(META_MS)} ms`);
  process.exitCode = cumple ? 0 : 1;
} finally {
  servidor.kill();
}
