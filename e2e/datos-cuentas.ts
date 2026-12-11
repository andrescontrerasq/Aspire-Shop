// Cliente de prueba para las e2e (valores de prueba, solo para la base local y la del CI). Se siembra
// ya verificado: el correo de verificación del simulador vive en la memoria del servidor y la e2e no
// puede leerlo; ese recorrido lo cubren las pruebas de integración.
export const CLIENTE_E2E = {
  id: "cliente-e2e-0001",
  nombre: "Ana Prueba",
  correo: "cliente.e2e@example.com",
  contrasena: "frase de prueba para e2e 2026",
} as const;

// --- Clientes propios de cada prueba -----------------------------------------------------------
// Los proyectos de escritorio y móvil corren en paralelo contra la misma base: cada prueba que
// cambia datos crea su cliente y no toca el de otra.

import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { sql } from "drizzle-orm";
import type { Page } from "@playwright/test";
import { crearConexion } from "../src/db/cliente";

const URL_BASE = process.env.DATABASE_URL ?? "postgres://tienda:sin-uso@localhost:5433/tienda";

export type ClienteDePrueba = { id: string; nombre: string; correo: string; contrasena: string };

export async function conBase<T>(
  usar: (db: ReturnType<typeof crearConexion>["db"]) => Promise<T>,
): Promise<T> {
  const { db, cerrar } = crearConexion(URL_BASE, { maxConexiones: 1 });
  try {
    return await usar(db);
  } finally {
    await cerrar();
  }
}

export async function sembrarCliente(nombre: string): Promise<ClienteDePrueba> {
  const id = `e2e-${randomUUID()}`;
  const cliente = {
    id,
    nombre,
    correo: `${id}@example.com`,
    contrasena: "otra frase de prueba para e2e 2026",
  };
  const hash = await hashPassword(cliente.contrasena);
  await conBase(async (db) => {
    await db.execute(
      sql`insert into clientes_web (id, nombre, correo, correo_verificado)
          values (${id}, ${nombre}, ${cliente.correo}, true)`,
    );
    await db.execute(
      sql`insert into cuentas_acceso (id, cuenta_id, proveedor, cliente_id, clave_hash)
          values (${`${id}-cred`}, ${id}, 'credential', ${id}, ${hash})`,
    );
    await db.execute(
      sql`insert into consentimientos (cliente_id, finalidad, otorgado, version_texto)
          values (${id}, 'privacidad', true, '2026-12-09'),
                 (${id}, 'contacto_comercial', false, '2026-12-09')`,
    );
  });
  return cliente;
}

export async function sembrarDireccion(clienteId: string, linea: string): Promise<string> {
  return conBase(async (db) => {
    const filas = await db.execute<{ id: string }>(
      sql`insert into direcciones (cliente_id, destinatario, linea, distrito, provincia, departamento, telefono, predeterminada)
          values (${clienteId}, 'Persona Ajena', ${linea}, 'Lince', 'Lima', 'Lima', '+51987654321', true)
          returning id`,
    );
    return filas[0]!.id;
  });
}

export async function ingresarComo(page: Page, cliente: ClienteDePrueba) {
  await page.goto("/cuenta/ingresar");
  await page.getByLabel("Correo electrónico").fill(cliente.correo);
  await page.getByLabel("Contraseña").fill(cliente.contrasena);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL(/\/cuenta$/);
}
