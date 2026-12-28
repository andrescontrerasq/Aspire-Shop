import { inspect } from "node:util";
import { DrizzleQueryError } from "drizzle-orm/errors";
import { expect, it, vi } from "vitest";
import { protegerRegistro } from "./registro";

const consolaFalsa = () => {
  const salida: unknown[][] = [];
  const anotar = (...datos: unknown[]) => void salida.push(datos);
  const consola = { error: anotar, warn: anotar, log: anotar, info: anotar };
  protegerRegistro(consola);
  return { consola, texto: () => salida.map((d) => d.map((x) => inspect(x)).join(" ")).join("\n") };
};
const errorDeConsulta = () =>
  new DrizzleQueryError(
    'select * from "clientes_web" where "correo" = $1',
    ["ana@example.com"],
    Object.assign(new Error("duplicate key"), {
      code: "23505",
      detail: "Key (correo)=(ana@example.com) already exists.",
    }),
  );

it("de una consulta fallida queda el código y dónde pasó, nunca los datos", () => {
  const { consola, texto } = consolaFalsa();
  consola.error(" ⨯", Object.assign(errorDeConsulta(), { digest: "1734188957" }));
  consola.warn(new Error("no se guardó", { cause: errorDeConsulta() }));
  consola.log({ error: errorDeConsulta() });
  consola.error(`[Better Auth]: ${String(errorDeConsulta())}`);
  consola.info(errorDeConsulta().stack);
  expect(texto()).not.toContain("ana@example.com");
  expect(texto()).toContain("23505");
  expect(texto()).toContain("referencia 1734188957");
  expect(texto()).toContain("registro.test.ts");
});

it("lo demás se registra igual", () => {
  const { consola, texto } = consolaFalsa();
  const error = new Error("otro problema");
  consola.error("[fotos]", error, { a: 1 });
  expect(texto()).toBe(`'[fotos]' ${inspect(error)} { a: 1 }`);
});

it("no se envuelve dos veces", () => {
  const error = vi.fn();
  const consola = { error, warn: error, log: error, info: error };
  protegerRegistro(consola);
  const primera = consola.error;
  protegerRegistro(consola);
  expect(consola.error).toBe(primera);
});
