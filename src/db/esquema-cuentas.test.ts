import { getTableConfig, type PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import {
  clientesWeb,
  consentimientos,
  cuentasAcceso,
  direcciones,
  limitesAuth,
  perfilesCliente,
  sesionesWeb,
  verificaciones,
} from "./esquema";

// El id de la cuenta viaja al ERP como `cliente_web_id`, que el contrato valida como UUID. Los id de
// las tablas de Better Auth los genera PostgreSQL (uuidv7), como en el ERP.

function columna(tabla: PgTable, nombre: string) {
  const col = getTableConfig(tabla).columns.find((c) => c.name === nombre);
  if (!col) throw new Error(`Falta la columna ${nombre}`);
  return col;
}

describe("ids de las cuentas", () => {
  it.each([
    ["clientes_web", clientesWeb],
    ["sesiones_web", sesionesWeb],
    ["cuentas_acceso", cuentasAcceso],
    ["verificaciones", verificaciones],
    ["limites_auth", limitesAuth],
  ] as const)("%s.id es UUID generado por la base con uuidv7()", (_, tabla) => {
    const id = columna(tabla, "id");
    expect(id.getSQLType()).toBe("uuid");
    expect(id.primary).toBe(true);
    expect(id.hasDefault).toBe(true);
    const valor = id.default as { queryChunks: { value: string[] }[] };
    expect(valor.queryChunks.flatMap((c) => c.value).join("")).toBe("uuidv7()");
  });

  it.each([
    ["sesiones_web", sesionesWeb],
    ["cuentas_acceso", cuentasAcceso],
    ["consentimientos", consentimientos],
    ["direcciones", direcciones],
    ["perfiles_cliente", perfilesCliente],
  ] as const)("%s.cliente_id es UUID", (_, tabla) => {
    expect(columna(tabla, "cliente_id").getSQLType()).toBe("uuid");
  });
});
