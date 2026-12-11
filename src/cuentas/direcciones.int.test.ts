import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { crearConexion } from "@/db/cliente";
import {
  actualizarDireccion,
  crearDireccion,
  eliminarDireccion,
  listarDirecciones,
  MAX_DIRECCIONES,
  marcarPredeterminada,
  obtenerDireccion,
} from "./direcciones";
import { esquemaDireccion } from "./direccion";

// Integración contra PostgreSQL real (ADR 0001): `pnpm db:up` y `pnpm db:migrate` antes.
const { db, cerrar } = crearConexion(process.env.DATABASE_URL ?? "");

async function crearCliente(id: string) {
  await db.execute(
    sql`insert into clientes_web (id, nombre, correo, correo_verificado) values (${id}, ${`Cliente ${id}`}, ${`${id}@example.com`}, true)`,
  );
}

function datos(cambios: Record<string, unknown> = {}) {
  return esquemaDireccion.parse({
    destinatario: "Ana Pérez",
    linea: "Av. Arequipa 1234, dpto. 502",
    referencia: "Frente al parque",
    distrito: "Lince",
    provincia: "Lima",
    departamento: "Lima",
    telefono: "987654321",
    ...cambios,
  });
}

beforeEach(async () => {
  await db.execute(sql`truncate table clientes_web cascade`);
  await crearCliente("ana");
  await crearCliente("luis");
});
afterAll(async () => {
  await cerrar();
});

describe("direcciones de la cuenta", () => {
  it("la primera dirección queda como predeterminada", async () => {
    const r = await crearDireccion(db, "ana", datos());
    expect(r.ok).toBe(true);
    const lista = await listarDirecciones(db, "ana");
    expect(lista).toHaveLength(1);
    expect(lista[0]!.predeterminada).toBe(true);
    expect(lista[0]!.telefono).toBe("+51987654321");
  });

  it("marcar una nueva como predeterminada deja solo una", async () => {
    await crearDireccion(db, "ana", datos());
    await crearDireccion(db, "ana", datos({ linea: "Jr. Otro 456", predeterminada: "on" }));
    const lista = await listarDirecciones(db, "ana");
    expect(lista.filter((d) => d.predeterminada)).toHaveLength(1);
    expect(lista.find((d) => d.predeterminada)!.linea).toBe("Jr. Otro 456");
  });

  it("una dirección sin marcar no cambia la predeterminada", async () => {
    await crearDireccion(db, "ana", datos());
    await crearDireccion(db, "ana", datos({ linea: "Jr. Otro 456" }));
    const lista = await listarDirecciones(db, "ana");
    expect(lista.find((d) => d.predeterminada)!.linea).toBe("Av. Arequipa 1234, dpto. 502");
  });

  it("la predeterminada va primero en la lista", async () => {
    await crearDireccion(db, "ana", datos());
    await crearDireccion(db, "ana", datos({ linea: "Jr. Otro 456", predeterminada: "on" }));
    const lista = await listarDirecciones(db, "ana");
    expect(lista[0]!.predeterminada).toBe(true);
  });

  it("actualiza una dirección propia", async () => {
    await crearDireccion(db, "ana", datos());
    const [dir] = await listarDirecciones(db, "ana");
    const r = await actualizarDireccion(db, "ana", dir!.id, datos({ distrito: "Miraflores" }));
    expect(r).toBe(true);
    expect((await listarDirecciones(db, "ana"))[0]!.distrito).toBe("Miraflores");
  });

  it("al eliminar la predeterminada, la más reciente que queda pasa a serlo", async () => {
    await crearDireccion(db, "ana", datos({ linea: "Primera 111" }));
    await crearDireccion(db, "ana", datos({ linea: "Segunda 222" }));
    await crearDireccion(db, "ana", datos({ linea: "Tercera 333" }));
    const lista = await listarDirecciones(db, "ana");
    const pred = lista.find((d) => d.predeterminada)!;
    expect(await eliminarDireccion(db, "ana", pred.id)).toBe(true);
    const despues = await listarDirecciones(db, "ana");
    expect(despues).toHaveLength(2);
    expect(despues.filter((d) => d.predeterminada)).toHaveLength(1);
    expect(despues.find((d) => d.predeterminada)!.linea).toBe("Tercera 333");
  });

  it("marcarPredeterminada cambia cuál es la única", async () => {
    await crearDireccion(db, "ana", datos({ linea: "Primera 111" }));
    await crearDireccion(db, "ana", datos({ linea: "Segunda 222" }));
    const segunda = (await listarDirecciones(db, "ana")).find((d) => d.linea === "Segunda 222")!;
    expect(await marcarPredeterminada(db, "ana", segunda.id)).toBe(true);
    const lista = await listarDirecciones(db, "ana");
    expect(lista.filter((d) => d.predeterminada).map((d) => d.linea)).toEqual(["Segunda 222"]);
  });

  it("no permite más de MAX_DIRECCIONES", async () => {
    for (let i = 0; i < MAX_DIRECCIONES; i++) {
      expect((await crearDireccion(db, "ana", datos({ linea: `Calle ${i} número 100` }))).ok).toBe(
        true,
      );
    }
    const r = await crearDireccion(db, "ana", datos({ linea: "Una más 999" }));
    expect(r).toEqual({ ok: false, motivo: "limite" });
    expect(await listarDirecciones(db, "ana")).toHaveLength(MAX_DIRECCIONES);
  });

  it("dos altas simultáneas no pasan del límite ni dejan dos predeterminadas", async () => {
    await Promise.all(
      Array.from({ length: MAX_DIRECCIONES + 4 }, (_, i) =>
        crearDireccion(db, "ana", datos({ linea: `Simultánea ${i} 100`, predeterminada: "on" })),
      ),
    );
    const lista = await listarDirecciones(db, "ana");
    expect(lista).toHaveLength(MAX_DIRECCIONES);
    expect(lista.filter((d) => d.predeterminada)).toHaveLength(1);
  });
});

describe("aislamiento entre cuentas", () => {
  it("una cuenta no ve las direcciones de otra", async () => {
    await crearDireccion(db, "ana", datos({ linea: "Casa de Ana 100" }));
    await crearDireccion(db, "luis", datos({ linea: "Casa de Luis 200" }));
    expect((await listarDirecciones(db, "ana")).map((d) => d.linea)).toEqual(["Casa de Ana 100"]);
    expect((await listarDirecciones(db, "luis")).map((d) => d.linea)).toEqual(["Casa de Luis 200"]);
  });

  it("no puede actualizar, eliminar ni marcar la dirección de otra", async () => {
    await crearDireccion(db, "luis", datos({ linea: "Casa de Luis 200" }));
    await crearDireccion(db, "luis", datos({ linea: "Oficina de Luis 300" }));
    const [primera] = await listarDirecciones(db, "luis");
    const ajena = primera!.id;

    expect(await actualizarDireccion(db, "ana", ajena, datos({ linea: "Hackeada 999" }))).toBe(
      false,
    );
    expect(await eliminarDireccion(db, "ana", ajena)).toBe(false);
    expect(await marcarPredeterminada(db, "ana", ajena)).toBe(false);

    const luis = await listarDirecciones(db, "luis");
    expect(luis).toHaveLength(2);
    expect(luis.map((d) => d.linea)).not.toContain("Hackeada 999");
    expect(luis[0]!.id).toBe(ajena);
  });

  it("obtenerDireccion devuelve la propia y null para la de otra o una inexistente", async () => {
    await crearDireccion(db, "luis", datos({ linea: "Casa de Luis 200" }));
    const [ajena] = await listarDirecciones(db, "luis");
    expect(await obtenerDireccion(db, "luis", ajena!.id)).not.toBeNull();
    expect(await obtenerDireccion(db, "ana", ajena!.id)).toBeNull();
    expect(await obtenerDireccion(db, "luis", "00000000-0000-4000-8000-000000000000")).toBeNull();
  });

  it("los límites son por cliente", async () => {
    for (let i = 0; i < MAX_DIRECCIONES; i++) {
      await crearDireccion(db, "ana", datos({ linea: `Calle ${i} número 100` }));
    }
    expect((await crearDireccion(db, "luis", datos())).ok).toBe(true);
  });
});
