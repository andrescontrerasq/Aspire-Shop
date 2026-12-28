import { describe, expect, it } from "vitest";
import { armarAviso, codigoDeError, leerDsn } from "./aviso";

const DSN = "https://abc123@o1.ingest.example.com/42";
const partes = (error: unknown) => {
  const { url, cuerpo } = armarAviso({
    destino: leerDsn(DSN)!,
    error,
    lugar: "/checkout/pedido/[numero]",
    entorno: "production",
    ahora: new Date("2026-12-28T10:00:00Z"),
  });
  const [cabecera, item, evento] = cuerpo.split("\n").map((l) => JSON.parse(l) as unknown);
  return { url, cuerpo, cabecera, item, evento: evento as Record<string, unknown> };
};

describe("leerDsn", () => {
  it("saca la dirección de envío y la clave pública", () => {
    expect(leerDsn(DSN)).toEqual({
      url: "https://o1.ingest.example.com/api/42/envelope/",
      clave: "abc123",
    });
  });
  it.each(["", "x", "http://abc@ejemplo.com/42", "https://ejemplo.com/42", "https://a@b.com/x"])(
    "rechaza %j",
    (dsn) => expect(leerDsn(dsn)).toBeNull(),
  );
});

describe("armarAviso", () => {
  it("usa el formato de sobre de Sentry", () => {
    const { url, cabecera, item, evento } = partes(new TypeError("x"));
    expect(url).toBe(
      "https://o1.ingest.example.com/api/42/envelope/?sentry_version=7&sentry_key=abc123",
    );
    expect(item).toEqual({ type: "event" });
    expect(cabecera).toMatchObject({ event_id: evento.event_id });
    expect(evento).toMatchObject({
      platform: "node",
      level: "error",
      environment: "production",
      timestamp: 1798452000,
      transaction: "/checkout/pedido/[numero]",
    });
    expect(evento.event_id).toMatch(/^[0-9a-f]{32}$/);
  });

  it("nunca lleva el mensaje, los datos de la consulta ni la carpeta del servidor", () => {
    const causa = Object.assign(new Error("clave repetida: ana@example.com"), { code: "23505" });
    const error = new Error(
      "Failed query: insert…\nparams: ana@example.com,40123456\n    at Av. Lima (123:4:5)",
      { cause: causa },
    );
    const { cuerpo, evento } = partes(error);
    for (const dato of ["ana@example.com", "40123456", "Av. Lima", "Failed query"]) {
      expect(cuerpo).not.toContain(dato);
    }
    expect(cuerpo).not.toContain(process.cwd().replaceAll("\\", "/"));
    expect(cuerpo).not.toContain(JSON.stringify(process.cwd()).slice(1, -1));
    const [valor] = (evento.exception as { values: Record<string, unknown>[] }).values;
    expect(valor).toMatchObject({ type: "Error", value: "23505" });
    const marcos = (valor!.stacktrace as { frames: { filename: string; lineno: number }[] }).frames;
    // Sentry espera la llamada más reciente al final.
    expect(marcos.at(-1)!.filename).toMatch(/aviso\.test\.ts$/);
    expect(marcos.at(-1)!.lineno).toBeGreaterThan(0);
  });

  it("lleva el código de referencia que ve la clienta", () => {
    const conDigest = (digest: string) => partes(Object.assign(new Error("x"), { digest })).evento;
    expect(conDigest("1234@E12").tags).toEqual({ referencia: "1234@E12" });
    expect(conDigest("ana@example.com").tags).toBeUndefined();
  });

  it("lee las líneas asíncronas de la pila", () => {
    const error = new Error("x");
    error.stack = "Error: x\n    at async file:///srv/a.js:3:7\n    at async Foo.b (/srv/b.js:1:2)";
    expect(partes(error).evento.exception).toMatchObject({
      values: [
        {
          stacktrace: {
            frames: [
              { filename: "/srv/b.js", function: "Foo.b", lineno: 1 },
              { filename: "srv/a.js", function: "?", lineno: 3 },
            ],
          },
        },
      ],
    });
  });

  it("acepta cualquier cosa lanzada, sin enviar su contenido", () => {
    const { cuerpo, evento } = partes("texto con ana@example.com");
    expect(cuerpo).not.toContain("ana@example.com");
    expect(evento.exception).toMatchObject({ values: [{ type: "Desconocido" }] });
  });

  it("un nombre de error raro no se copia", () => {
    const error = new Error("x");
    error.name = "ana@example.com";
    expect(partes(error).cuerpo).not.toContain("ana@example.com");
  });
});

it("codigoDeError busca en las causas y solo acepta códigos", () => {
  expect(codigoDeError(new Error("x", { cause: { code: "ECONNREFUSED" } }))).toBe("ECONNREFUSED");
  expect(codigoDeError({ code: "ana@example.com" })).toBeNull();
  expect(codigoDeError(null)).toBeNull();
});
