import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { crearConexion } from "@/db/cliente";
import { registrarConsentimientosDeAlta } from "./consentimientos";
import {
  actualizarNombre,
  cambiarConsentimientoContacto,
  guardarDocumento,
  obtenerPerfil,
} from "./perfil";

// Integración contra PostgreSQL real (ADR 0001): `pnpm db:up` y `pnpm db:migrate` antes.
const { db, cerrar } = crearConexion(process.env.DATABASE_URL ?? "");

// Los id de cuenta son UUID (los genera PostgreSQL; aquí se fijan para leer las pruebas).
const ANA = "5b0f1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d";
const LUIS = "6c1a2b3c-4d5e-4f6a-9b7c-8d9e0f1a2b3c";
const NOMBRES: Record<string, string> = { [ANA]: "ana", [LUIS]: "luis" };

async function crearCliente(id: string) {
  const nombre = NOMBRES[id] ?? id;
  await db.execute(
    sql`insert into clientes_web (id, nombre, correo, correo_verificado) values (${id}, ${`Cliente ${nombre}`}, ${`${nombre}@example.com`}, true)`,
  );
  await registrarConsentimientosDeAlta(db, id, { aceptaContacto: false });
}

beforeEach(async () => {
  await db.execute(sql`truncate table clientes_web cascade`);
  await crearCliente(ANA);
  await crearCliente(LUIS);
});
afterAll(async () => {
  await cerrar();
});

describe("perfil de la cuenta", () => {
  it("devuelve nombre, correo, sin documento y sin contacto comercial al inicio", async () => {
    expect(await obtenerPerfil(db, ANA)).toEqual({
      nombre: "Cliente ana",
      correo: "ana@example.com",
      documento: null,
      aceptaContacto: false,
    });
  });

  it("devuelve null para una cliente que no existe", async () => {
    expect(await obtenerPerfil(db, "7d2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d")).toBeNull();
  });

  it("guarda y reemplaza el documento sin tocar el de otra cuenta", async () => {
    await guardarDocumento(db, ANA, { tipoDocumento: "dni", numeroDocumento: "12345678" });
    await guardarDocumento(db, LUIS, { tipoDocumento: "ruc", numeroDocumento: "20100070970" });
    await guardarDocumento(db, ANA, { tipoDocumento: "ruc", numeroDocumento: "20100070970" });
    expect((await obtenerPerfil(db, ANA))!.documento).toEqual({
      tipo: "ruc",
      numero: "20100070970",
    });
    expect((await obtenerPerfil(db, LUIS))!.documento).toEqual({
      tipo: "ruc",
      numero: "20100070970",
    });
  });

  it("dos cuentas pueden tener el mismo documento (no es único)", async () => {
    await guardarDocumento(db, ANA, { tipoDocumento: "dni", numeroDocumento: "12345678" });
    await expect(
      guardarDocumento(db, LUIS, { tipoDocumento: "dni", numeroDocumento: "12345678" }),
    ).resolves.toBeUndefined();
  });

  it("actualiza solo el nombre de la cuenta indicada", async () => {
    await actualizarNombre(db, ANA, "Ana María Pérez");
    expect((await obtenerPerfil(db, ANA))!.nombre).toBe("Ana María Pérez");
    expect((await obtenerPerfil(db, LUIS))!.nombre).toBe("Cliente luis");
  });
});

describe("consentimiento de contacto comercial", () => {
  const filas = async (id: string) =>
    Number(
      (
        await db.execute<{ n: number }>(
          sql`select count(*)::int as n from consentimientos where cliente_id = ${id} and finalidad = 'contacto_comercial'`,
        )
      )[0]!.n,
    );

  it("activar y desactivar agregan filas y la vigente es la última", async () => {
    expect(await filas(ANA)).toBe(1);
    await cambiarConsentimientoContacto(db, ANA, true);
    expect((await obtenerPerfil(db, ANA))!.aceptaContacto).toBe(true);
    await cambiarConsentimientoContacto(db, ANA, false);
    expect((await obtenerPerfil(db, ANA))!.aceptaContacto).toBe(false);
    expect(await filas(ANA)).toBe(3);
  });

  it("repetir el mismo valor no agrega filas", async () => {
    await cambiarConsentimientoContacto(db, ANA, false);
    await cambiarConsentimientoContacto(db, ANA, false);
    expect(await filas(ANA)).toBe(1);
  });

  it("el cambio de una cuenta no afecta a la otra", async () => {
    await cambiarConsentimientoContacto(db, ANA, true);
    expect((await obtenerPerfil(db, LUIS))!.aceptaContacto).toBe(false);
  });
});

describe("eliminar una cuenta borra sus datos", () => {
  it("al borrar el cliente se van direcciones, documento y consentimientos", async () => {
    await guardarDocumento(db, ANA, { tipoDocumento: "dni", numeroDocumento: "12345678" });
    await db.execute(
      sql`insert into direcciones (cliente_id, destinatario, linea, distrito, provincia, departamento, telefono)
          values (${ANA}, 'Ana', 'Calle 123', 'Lince', 'Lima', 'Lima', '+51987654321')`,
    );
    await db.execute(sql`delete from clientes_web where id = ${ANA}`);
    for (const tabla of ["direcciones", "perfiles_cliente", "consentimientos", "sesiones_web"]) {
      const r = await db.execute<{ n: number }>(
        sql`select count(*)::int as n from ${sql.identifier(tabla)} where cliente_id = ${ANA}`,
      );
      expect(r[0]!.n).toBe(0);
    }
    const luis = await db.execute<{ n: number }>(
      sql`select count(*)::int as n from consentimientos where cliente_id = ${LUIS}`,
    );
    expect(luis[0]!.n).toBe(2);
  });
});
