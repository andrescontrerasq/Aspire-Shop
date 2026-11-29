import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { crearConexion } from "@/db/cliente";
import { esquemaReclamo, type DatosReclamo } from "./esquema";
import { registrarReclamo } from "./registrar";

// Integración contra PostgreSQL real (ADR 0001): `pnpm db:up` y `pnpm db:migrate` antes.
const { db, cerrar } = crearConexion(process.env.DATABASE_URL ?? "");

beforeEach(async () => {
  await db.execute(sql`truncate table reclamos restart identity`);
});
afterAll(async () => {
  await cerrar();
});

function datos(cambios: Record<string, unknown> = {}): DatosReclamo {
  return esquemaReclamo.parse({
    tipoDocumento: "dni",
    numeroDocumento: "45678912",
    nombre: "Ana Pérez Rojas",
    domicilio: "Jr. Ejemplo 456, Lima",
    correo: "ana@ejemplo.pe",
    tipoBien: "producto",
    descripcionBien: "Zapatilla de running",
    montoReclamado: "120.50",
    tipo: "reclamo",
    detalle: "La suela se despegó a la segunda semana.",
    pedidoConsumidor: "Quiero el cambio.",
    consentimiento: "on",
    ...cambios,
  });
}

describe("registrarReclamo", () => {
  it("guarda el reclamo y devuelve su número", async () => {
    const r = await registrarReclamo(db, datos(), new Date("2026-12-01T15:00:00Z"));
    expect(r.numero).toBe("R-2026-000001");
    const filas = await db.execute(
      sql`select tipo, monto_reclamado::text as monto, consentimiento_en, estado from reclamos`,
    );
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({ tipo: "reclamo", monto: "120.50", estado: "recibido" });
    // El consentimiento queda con el instante exacto del envío (db.execute lo devuelve como texto).
    expect(new Date(String(filas[0]?.consentimiento_en)).toISOString()).toBe(
      "2026-12-01T15:00:00.000Z",
    );
  });

  it("numera de forma correlativa", async () => {
    const a = await registrarReclamo(db, datos(), new Date("2026-12-01T15:00:00Z"));
    const b = await registrarReclamo(db, datos(), new Date("2026-12-01T15:01:00Z"));
    expect([a.numero, b.numero]).toEqual(["R-2026-000001", "R-2026-000002"]);
  });

  it("guarda sin monto cuando no se indicó", async () => {
    await registrarReclamo(db, datos({ montoReclamado: "" }));
    const filas = await db.execute(sql`select monto_reclamado from reclamos`);
    expect(filas[0]?.monto_reclamado).toBeNull();
  });

  it("diez reclamos simultáneos reciben números distintos", async () => {
    const todos = await Promise.all(
      Array.from({ length: 10 }, () =>
        registrarReclamo(db, datos(), new Date("2026-12-01T15:00:00Z")),
      ),
    );
    expect(new Set(todos.map((r) => r.numero)).size).toBe(10);
  });
});
