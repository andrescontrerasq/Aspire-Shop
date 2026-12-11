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

async function crearCliente(id: string) {
  await db.execute(
    sql`insert into clientes_web (id, nombre, correo, correo_verificado) values (${id}, ${`Cliente ${id}`}, ${`${id}@example.com`}, true)`,
  );
  await registrarConsentimientosDeAlta(db, id, { aceptaContacto: false });
}

beforeEach(async () => {
  await db.execute(sql`truncate table clientes_web cascade`);
  await crearCliente("ana");
  await crearCliente("luis");
});
afterAll(async () => {
  await cerrar();
});

describe("perfil de la cuenta", () => {
  it("devuelve nombre, correo, sin documento y sin contacto comercial al inicio", async () => {
    expect(await obtenerPerfil(db, "ana")).toEqual({
      nombre: "Cliente ana",
      correo: "ana@example.com",
      documento: null,
      aceptaContacto: false,
    });
  });

  it("devuelve null para una cliente que no existe", async () => {
    expect(await obtenerPerfil(db, "nadie")).toBeNull();
  });

  it("guarda y reemplaza el documento sin tocar el de otra cuenta", async () => {
    await guardarDocumento(db, "ana", { tipoDocumento: "dni", numeroDocumento: "12345678" });
    await guardarDocumento(db, "luis", { tipoDocumento: "ruc", numeroDocumento: "20100070970" });
    await guardarDocumento(db, "ana", { tipoDocumento: "ruc", numeroDocumento: "20100070970" });
    expect((await obtenerPerfil(db, "ana"))!.documento).toEqual({
      tipo: "ruc",
      numero: "20100070970",
    });
    expect((await obtenerPerfil(db, "luis"))!.documento).toEqual({
      tipo: "ruc",
      numero: "20100070970",
    });
  });

  it("dos cuentas pueden tener el mismo documento (no es único)", async () => {
    await guardarDocumento(db, "ana", { tipoDocumento: "dni", numeroDocumento: "12345678" });
    await expect(
      guardarDocumento(db, "luis", { tipoDocumento: "dni", numeroDocumento: "12345678" }),
    ).resolves.toBeUndefined();
  });

  it("actualiza solo el nombre de la cuenta indicada", async () => {
    await actualizarNombre(db, "ana", "Ana María Pérez");
    expect((await obtenerPerfil(db, "ana"))!.nombre).toBe("Ana María Pérez");
    expect((await obtenerPerfil(db, "luis"))!.nombre).toBe("Cliente luis");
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
    expect(await filas("ana")).toBe(1);
    await cambiarConsentimientoContacto(db, "ana", true);
    expect((await obtenerPerfil(db, "ana"))!.aceptaContacto).toBe(true);
    await cambiarConsentimientoContacto(db, "ana", false);
    expect((await obtenerPerfil(db, "ana"))!.aceptaContacto).toBe(false);
    expect(await filas("ana")).toBe(3);
  });

  it("repetir el mismo valor no agrega filas", async () => {
    await cambiarConsentimientoContacto(db, "ana", false);
    await cambiarConsentimientoContacto(db, "ana", false);
    expect(await filas("ana")).toBe(1);
  });

  it("el cambio de una cuenta no afecta a la otra", async () => {
    await cambiarConsentimientoContacto(db, "ana", true);
    expect((await obtenerPerfil(db, "luis"))!.aceptaContacto).toBe(false);
  });
});

describe("eliminar una cuenta borra sus datos", () => {
  it("al borrar el cliente se van direcciones, documento y consentimientos", async () => {
    await guardarDocumento(db, "ana", { tipoDocumento: "dni", numeroDocumento: "12345678" });
    await db.execute(
      sql`insert into direcciones (cliente_id, destinatario, linea, distrito, provincia, departamento, telefono)
          values ('ana', 'Ana', 'Calle 123', 'Lince', 'Lima', 'Lima', '+51987654321')`,
    );
    await db.execute(sql`delete from clientes_web where id = 'ana'`);
    for (const tabla of ["direcciones", "perfiles_cliente", "consentimientos", "sesiones_web"]) {
      const r = await db.execute<{ n: number }>(
        sql.raw(`select count(*)::int as n from ${tabla} where cliente_id = 'ana'`),
      );
      expect(r[0]!.n).toBe(0);
    }
    const luis = await db.execute<{ n: number }>(
      sql`select count(*)::int as n from consentimientos where cliente_id = 'luis'`,
    );
    expect(luis[0]!.n).toBe(2);
  });
});
