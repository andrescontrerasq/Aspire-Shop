import { describe, expect, it } from "vitest";
import { leerEntorno } from "./entorno";

const valido = {
  NODE_ENV: "production",
  DATABASE_URL: "postgres://tienda:clave-secreta@localhost:5433/tienda",
  SITE_URL: "https://tienda.example.pe",
};

describe("leerEntorno", () => {
  it("acepta un entorno completo", () => {
    const entorno = leerEntorno(valido);
    expect(entorno.SITE_URL).toBe("https://tienda.example.pe");
    expect(entorno.NODE_ENV).toBe("production");
  });

  it("usa development si NODE_ENV no viene", () => {
    const { NODE_ENV: _omitida, ...resto } = valido;
    expect(leerEntorno(resto).NODE_ENV).toBe("development");
  });

  it("rechaza si falta DATABASE_URL y nombra la variable", () => {
    const { DATABASE_URL: _omitida, ...resto } = valido;
    expect(() => leerEntorno(resto)).toThrow(/DATABASE_URL/);
  });

  it("rechaza una DATABASE_URL que no es de PostgreSQL", () => {
    expect(() => leerEntorno({ ...valido, DATABASE_URL: "mysql://x@localhost/db" })).toThrow(
      /DATABASE_URL/,
    );
  });

  it("exige https en SITE_URL en producción", () => {
    expect(() => leerEntorno({ ...valido, SITE_URL: "http://tienda.example.pe" })).toThrow(
      /SITE_URL/,
    );
  });

  it("en producción permite http solo para localhost (build local y e2e)", () => {
    expect(leerEntorno({ ...valido, SITE_URL: "http://localhost:3100" }).SITE_URL).toBe(
      "http://localhost:3100",
    );
    expect(() => leerEntorno({ ...valido, SITE_URL: "http://localhost.evil.pe" })).toThrow(
      /SITE_URL/,
    );
  });

  it("permite http en SITE_URL en desarrollo", () => {
    const entorno = leerEntorno({
      ...valido,
      NODE_ENV: "development",
      SITE_URL: "http://localhost:3000",
    });
    expect(entorno.SITE_URL).toBe("http://localhost:3000");
  });

  it("no es indexable salvo que SITE_INDEXABLE sea true", () => {
    expect(leerEntorno(valido).SITE_INDEXABLE).toBe(false);
    expect(leerEntorno({ ...valido, SITE_INDEXABLE: "true" }).SITE_INDEXABLE).toBe(true);
    expect(() => leerEntorno({ ...valido, SITE_INDEXABLE: "si" })).toThrow(/SITE_INDEXABLE/);
  });

  it("nunca incluye valores en el mensaje de error (pueden ser secretos)", () => {
    let mensaje = "";
    try {
      leerEntorno({ ...valido, SITE_URL: "no-es-url" });
    } catch (error) {
      mensaje = (error as Error).message;
    }
    expect(mensaje).toMatch(/SITE_URL/);
    expect(mensaje).not.toContain("clave-secreta");
    expect(mensaje).not.toContain("no-es-url");
  });
});

describe("secretos de los eventos del ERP", () => {
  it("son opcionales (el receptor responde 503 si falta el actual)", () => {
    const entorno = leerEntorno(valido);
    expect(entorno.EVENTOS_SECRETO_ACTUAL).toBeUndefined();
    expect(entorno.EVENTOS_SECRETO_ANTERIOR).toBeUndefined();
  });

  it("aceptan secretos de 32 caracteres o más", () => {
    const entorno = leerEntorno({
      ...valido,
      EVENTOS_SECRETO_ACTUAL: "a".repeat(32),
      EVENTOS_SECRETO_ANTERIOR: "b".repeat(48),
    });
    expect(entorno.EVENTOS_SECRETO_ACTUAL).toBe("a".repeat(32));
  });

  it("rechazan un secreto corto y nombran la variable sin mostrar su valor", () => {
    const corto = "corto-123";
    expect(() => leerEntorno({ ...valido, EVENTOS_SECRETO_ACTUAL: corto })).toThrow(
      /EVENTOS_SECRETO_ACTUAL/,
    );
    try {
      leerEntorno({ ...valido, EVENTOS_SECRETO_ANTERIOR: corto });
    } catch (error) {
      expect(String(error)).not.toContain(corto);
    }
  });

  it("tratan una variable vacía como ausente", () => {
    expect(
      leerEntorno({ ...valido, EVENTOS_SECRETO_ANTERIOR: "" }).EVENTOS_SECRETO_ANTERIOR,
    ).toBeUndefined();
  });
});
