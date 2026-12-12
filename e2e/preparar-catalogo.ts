import { sql } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { crearConexion } from "../src/db/cliente";
import { sembrarCatalogoDeEjemplo } from "../src/catalogo/sembrar";
import { CLIENTE_E2E } from "./datos-cuentas";
import { prepararFotoDeEjemplo } from "./preparar-fotos";

// Antes de las e2e se siembra el catálogo de ejemplo en la base de pruebas (la misma que usa el
// servidor de las e2e). Las páginas leen la base: sin esto no habría productos. También se siembra
// un cliente con el correo ya verificado, para probar el ingreso.
export default async function preparar() {
  const url = process.env.DATABASE_URL ?? "postgres://tienda:sin-uso@localhost:5433/tienda";
  const { db, cerrar } = crearConexion(url, { maxConexiones: 1 });
  try {
    await sembrarCatalogoDeEjemplo(db);
    await prepararFotoDeEjemplo(db);
    const hash = await hashPassword(CLIENTE_E2E.contrasena);
    await db.execute(sql`delete from clientes_web where id = ${CLIENTE_E2E.id}`);
    await db.execute(sql`delete from clientes_web where correo = ${CLIENTE_E2E.correo}`);
    await db.execute(
      sql`insert into clientes_web (id, nombre, correo, correo_verificado)
          values (${CLIENTE_E2E.id}, ${CLIENTE_E2E.nombre}, ${CLIENTE_E2E.correo}, true)`,
    );
    await db.execute(
      sql`insert into cuentas_acceso (id, cuenta_id, proveedor, cliente_id, clave_hash)
          values (${`${CLIENTE_E2E.id}-cred`}, ${CLIENTE_E2E.id}, 'credential', ${CLIENTE_E2E.id}, ${hash})`,
    );
    await db.execute(
      sql`insert into consentimientos (cliente_id, finalidad, otorgado, version_texto)
          values (${CLIENTE_E2E.id}, 'privacidad', true, '2026-12-09'),
                 (${CLIENTE_E2E.id}, 'contacto_comercial', false, '2026-12-09')`,
    );
  } finally {
    await cerrar();
  }
}
