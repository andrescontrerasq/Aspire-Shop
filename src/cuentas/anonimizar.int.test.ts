import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { Evento } from "../../contratos/esquemas";
import { aplicarEvento } from "@/catalogo/aplicar";
import { crearConexion } from "@/db/cliente";
import { procesarEvento } from "@/eventos/procesar";
import { claveDeCorreo } from "./limite-intentos";

// Integración contra PostgreSQL real (ADR 0001): `pnpm db:up` y `pnpm db:migrate` antes.
// Evento `cliente_anonimizado` (tienda.md 4.1; clientes.md sección 14, C10 y CA-P5).

const { db, cerrar } = crearConexion(process.env.DATABASE_URL ?? "");

const ANA = "5b0f1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d";
const LUIS = "6c1a2b3c-4d5e-4f6a-9b7c-8d9e0f1a2b3c";

async function crearCuentaCompleta(id: string, correo: string) {
  await db.execute(
    sql`insert into clientes_web (id, nombre, correo, correo_verificado) values (${id}, ${"Cliente"}, ${correo}, true)`,
  );
  await db.execute(
    sql`insert into sesiones_web (id, expira_en, token, cliente_id) values (${randomUUID()}, now() + interval '1 day', ${randomUUID()}, ${id})`,
  );
  await db.execute(
    sql`insert into cuentas_acceso (id, cuenta_id, proveedor, cliente_id, clave_hash) values (${randomUUID()}, ${id}, 'credential', ${id}, 'hash')`,
  );
  await db.execute(
    sql`insert into consentimientos (cliente_id, finalidad, otorgado, version_texto) values (${id}, 'privacidad', true, '2026-12-11')`,
  );
  await db.execute(
    sql`insert into direcciones (cliente_id, destinatario, linea, distrito, provincia, departamento, telefono, predeterminada)
        values (${id}, 'Ana Pérez', 'Av. Arequipa 1234', 'Lince', 'Lima', 'Lima', '+51987654321', true)`,
  );
  await db.execute(sql`insert into favoritos (cliente_id, codigo) values (${id}, 'EJ-ZAP-001')`);
  await db.execute(
    sql`insert into perfiles_cliente (cliente_id, tipo_documento, numero_documento) values (${id}, 'dni', '12345678')`,
  );
  // Enlace de recuperación de Better Auth: el valor es el id de la cuenta.
  await db.execute(
    sql`insert into verificaciones (id, identificador, valor, expira_en) values (${randomUUID()}, ${`reset-password:${randomUUID()}`}, ${id}, now() + interval '1 hour')`,
  );
  await db.execute(
    sql`insert into limites_auth (id, clave, conteo, ultima_solicitud) values (${randomUUID()}, ${claveDeCorreo("ingreso", correo)}, 1, 0)`,
  );
}

async function contar(tabla: string, columna: string, valor: string): Promise<number> {
  const filas = await db.execute<{ n: number }>(
    sql`select count(*)::int as n from ${sql.identifier(tabla)} where ${sql.identifier(columna)} = ${valor}`,
  );
  return filas[0]!.n;
}

async function rastrosDe(id: string, correo: string) {
  return {
    cuenta: await contar("clientes_web", "id", id),
    sesiones: await contar("sesiones_web", "cliente_id", id),
    acceso: await contar("cuentas_acceso", "cliente_id", id),
    consentimientos: await contar("consentimientos", "cliente_id", id),
    direcciones: await contar("direcciones", "cliente_id", id),
    favoritos: await contar("favoritos", "cliente_id", id),
    perfil: await contar("perfiles_cliente", "cliente_id", id),
    verificaciones: await contar("verificaciones", "valor", id),
    limites: await contar("limites_auth", "clave", claveDeCorreo("ingreso", correo)),
  };
}

const NADA = {
  cuenta: 0,
  sesiones: 0,
  acceso: 0,
  consentimientos: 0,
  direcciones: 0,
  favoritos: 0,
  perfil: 0,
  verificaciones: 0,
  limites: 0,
};
const TODO = {
  cuenta: 1,
  sesiones: 1,
  acceso: 1,
  consentimientos: 1,
  direcciones: 1,
  favoritos: 1,
  perfil: 1,
  verificaciones: 1,
  limites: 1,
};

let secuencia = 0;
function anonimizado(entidadId: string, version = String(++secuencia)): Evento {
  return {
    id: randomUUID(),
    tipo: "cliente_anonimizado",
    entidad_id: entidadId,
    version,
    ocurrido_en: "2026-12-16T18:00:00.000Z",
    esquema: 1,
    datos: { anonimizado_en: "2026-12-16T18:00:00.000Z" },
  };
}

beforeEach(async () => {
  await db.execute(sql`truncate table
    clientes_web, verificaciones, limites_auth, eventos_procesados, versiones_entidad cascade`);
  await crearCuentaCompleta(ANA, "ana@example.com");
  await crearCuentaCompleta(LUIS, "luis@example.com");
});
afterAll(async () => {
  await cerrar();
});

describe("evento cliente_anonimizado", () => {
  it("borra la cuenta y todos sus datos, y deja intacta la de otra persona", async () => {
    const estado = await procesarEvento(db, anonimizado(ANA), aplicarEvento);
    expect(estado).toBe("procesado");
    expect(await rastrosDe(ANA, "ana@example.com")).toEqual(NADA);
    expect(await rastrosDe(LUIS, "luis@example.com")).toEqual(TODO);
  });

  it("con una cuenta que no existe se acepta igual y no toca nada", async () => {
    const estado = await procesarEvento(db, anonimizado(randomUUID()), aplicarEvento);
    expect(estado).toBe("procesado");
    expect(await rastrosDe(ANA, "ana@example.com")).toEqual(TODO);
    expect(await rastrosDe(LUIS, "luis@example.com")).toEqual(TODO);
  });

  it("el mismo evento repetido no falla: es un duplicado", async () => {
    const evento = anonimizado(ANA);
    expect(await procesarEvento(db, evento, aplicarEvento)).toBe("procesado");
    expect(await procesarEvento(db, evento, aplicarEvento)).toBe("repetido");
    expect(await rastrosDe(ANA, "ana@example.com")).toEqual(NADA);
  });

  it("un reenvío con otro id y versión mayor tampoco falla, con la cuenta ya borrada", async () => {
    expect(await procesarEvento(db, anonimizado(ANA, "10"), aplicarEvento)).toBe("procesado");
    expect(await procesarEvento(db, anonimizado(ANA, "11"), aplicarEvento)).toBe("procesado");
    expect(await procesarEvento(db, anonimizado(ANA, "9"), aplicarEvento)).toBe("ignorado");
    expect(await rastrosDe(LUIS, "luis@example.com")).toEqual(TODO);
  });
});
