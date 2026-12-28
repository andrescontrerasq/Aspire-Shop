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

describe("límites de la búsqueda y proxies de confianza", () => {
  it("tienen valores por defecto", () => {
    const entorno = leerEntorno(valido);
    expect(entorno.PROXIES_CONFIABLES).toBe(1);
    expect(entorno.BUSQUEDA_LIMITE_POR_MINUTO).toBe(30);
    expect(entorno.BUSQUEDA_LIMITE_GLOBAL_POR_MINUTO).toBe(600);
  });

  it("aceptan enteros dentro del rango y tratan la variable vacía como ausente", () => {
    const entorno = leerEntorno({
      ...valido,
      PROXIES_CONFIABLES: "2",
      BUSQUEDA_LIMITE_POR_MINUTO: "60",
      BUSQUEDA_LIMITE_GLOBAL_POR_MINUTO: "",
    });
    expect(entorno.PROXIES_CONFIABLES).toBe(2);
    expect(entorno.BUSQUEDA_LIMITE_POR_MINUTO).toBe(60);
    expect(entorno.BUSQUEDA_LIMITE_GLOBAL_POR_MINUTO).toBe(600);
  });

  it.each([
    ["PROXIES_CONFIABLES", "0"],
    ["PROXIES_CONFIABLES", "6"],
    ["PROXIES_CONFIABLES", "uno"],
    ["BUSQUEDA_LIMITE_POR_MINUTO", "0"],
    ["BUSQUEDA_LIMITE_POR_MINUTO", "1.5"],
    ["BUSQUEDA_LIMITE_GLOBAL_POR_MINUTO", "-3"],
    ["SENTRY_DSN", "http://abc@ejemplo.com/42"],
  ])("rechazan %s=%s y nombran la variable", (variable, valor) => {
    expect(() => leerEntorno({ ...valido, [variable]: valor })).toThrow(new RegExp(variable));
  });
});

describe("leerEntorno: datos de la empresa", () => {
  it("son opcionales", () => {
    expect(leerEntorno(valido).EMPRESA_RUC).toBeUndefined();
  });

  it("acepta un RUC válido y un correo válido", () => {
    const e = leerEntorno({
      ...valido,
      EMPRESA_RUC: "20100070970",
      EMPRESA_CORREO: "contacto@ejemplo.pe",
    });
    expect(e.EMPRESA_RUC).toBe("20100070970");
    expect(e.EMPRESA_CORREO).toBe("contacto@ejemplo.pe");
  });

  it("rechaza un RUC con verificador incorrecto y nombra la variable", () => {
    expect(() => leerEntorno({ ...valido, EMPRESA_RUC: "20100070971" })).toThrow(/EMPRESA_RUC/);
  });

  it("rechaza un correo inválido y nombra la variable", () => {
    expect(() => leerEntorno({ ...valido, EMPRESA_CORREO: "no-es-correo" })).toThrow(
      /EMPRESA_CORREO/,
    );
  });

  it("un valor vacío cuenta como ausente", () => {
    expect(leerEntorno({ ...valido, EMPRESA_RUC: "" }).EMPRESA_RUC).toBeUndefined();
  });
});

describe("leerEntorno: contacto público", () => {
  it("son opcionales", () => {
    const e = leerEntorno(valido);
    expect(e.WHATSAPP_NUMERO).toBeUndefined();
    expect(e.INSTAGRAM_URL).toBeUndefined();
  });

  it("acepta un celular y perfiles https de cada red", () => {
    const e = leerEntorno({
      ...valido,
      WHATSAPP_NUMERO: "999 888 777",
      INSTAGRAM_URL: "https://www.instagram.com/aspire",
      FACEBOOK_URL: "https://facebook.com/aspire",
      TIKTOK_URL: "https://www.tiktok.com/@aspire",
    });
    expect(e.WHATSAPP_NUMERO).toBe("999 888 777");
    expect(e.TIKTOK_URL).toBe("https://www.tiktok.com/@aspire");
  });

  it.each([
    ["WHATSAPP_NUMERO", "12345"],
    ["INSTAGRAM_URL", "http://instagram.com/aspire"],
    ["FACEBOOK_URL", "https://otra-red.com/aspire"],
    ["TIKTOK_URL", "javascript:alert(1)"],
  ])("rechaza %s=%s y nombra la variable sin mostrar el valor", (variable, valor) => {
    let mensaje = "";
    try {
      leerEntorno({ ...valido, [variable]: valor });
    } catch (e) {
      mensaje = (e as Error).message;
    }
    expect(mensaje).toMatch(new RegExp(variable));
    expect(mensaje).not.toContain(valor);
  });
});

describe("leerEntorno: API del ERP", () => {
  const token = `asp_${"x".repeat(43)}`;

  it("son opcionales (sin ellas no se reconcilia)", () => {
    const entorno = leerEntorno(valido);
    expect(entorno.ERP_API_URL).toBeUndefined();
    expect(entorno.ERP_API_TOKEN).toBeUndefined();
  });

  it("acepta https y un token largo", () => {
    const entorno = leerEntorno({
      ...valido,
      ERP_API_URL: "https://erp.example.pe",
      ERP_API_TOKEN: token,
    });
    expect(entorno.ERP_API_URL).toBe("https://erp.example.pe");
    expect(entorno.ERP_API_TOKEN).toBe(token);
  });

  it("permite http hacia localhost solo fuera de producción", () => {
    const local = { ...valido, ERP_API_URL: "http://localhost:3200" };
    expect(leerEntorno({ ...local, NODE_ENV: "development" }).ERP_API_URL).toBe(
      "http://localhost:3200",
    );
    expect(() => leerEntorno(local)).toThrow(/ERP_API_URL/);
    expect(() =>
      leerEntorno({ ...valido, NODE_ENV: "development", ERP_API_URL: "http://erp.example.pe" }),
    ).toThrow(/ERP_API_URL/);
  });

  it("rechaza usuario y clave en la URL", () => {
    expect(() =>
      leerEntorno({ ...valido, ERP_API_URL: "https://yo:clave@erp.example.pe" }),
    ).toThrow(/ERP_API_URL/);
  });

  it("rechaza un token corto sin mostrarlo", () => {
    const corto = "asp_corto";
    let mensaje = "";
    try {
      leerEntorno({ ...valido, ERP_API_TOKEN: corto });
    } catch (error) {
      mensaje = String(error);
    }
    expect(mensaje).toMatch(/ERP_API_TOKEN/);
    expect(mensaje).not.toContain(corto);
  });
});

describe("leerEntorno: almacén de fotos", () => {
  const r2: Record<string, string> = {
    FOTOS_ALMACEN: "r2",
    R2_CUENTA_ID: "abc123def456",
    R2_BUCKET_FOTOS: "aspire-tienda-fotos",
    R2_ACCESS_KEY_ID: "llave",
    R2_SECRET_ACCESS_KEY: "secreto-muy-secreto",
  };

  it("por defecto usa la carpeta y no pide llaves", () => {
    expect(leerEntorno(valido).FOTOS_ALMACEN).toBe("carpeta");
  });

  it("acepta r2 con todas sus variables", () => {
    expect(leerEntorno({ ...valido, ...r2 }).FOTOS_ALMACEN).toBe("r2");
  });

  it("con r2 exige cada variable y nombra la que falta, sin mostrar valores", () => {
    for (const falta of [
      "R2_CUENTA_ID",
      "R2_BUCKET_FOTOS",
      "R2_ACCESS_KEY_ID",
      "R2_SECRET_ACCESS_KEY",
    ]) {
      const { [falta]: _omitida, ...resto } = r2;
      const accion = () => leerEntorno({ ...valido, ...resto });
      expect(accion).toThrow(new RegExp(falta));
      expect(accion).not.toThrow(/secreto-muy-secreto/);
    }
  });

  it("rechaza una cuenta o un bucket con caracteres que alterarían la URL", () => {
    expect(() => leerEntorno({ ...valido, ...r2, R2_CUENTA_ID: "a/b" })).toThrow(/R2_CUENTA_ID/);
    expect(() => leerEntorno({ ...valido, ...r2, R2_BUCKET_FOTOS: "../x" })).toThrow(
      /R2_BUCKET_FOTOS/,
    );
  });
});

describe("PEDIDOS_WEB_ACTIVOS", () => {
  it("está apagado si no se define o viene vacío", () => {
    expect(leerEntorno(valido).PEDIDOS_WEB_ACTIVOS).toBe(false);
    expect(leerEntorno({ ...valido, PEDIDOS_WEB_ACTIVOS: "" }).PEDIDOS_WEB_ACTIVOS).toBe(false);
  });

  it("solo se enciende con true y rechaza otra cosa", () => {
    expect(leerEntorno({ ...valido, PEDIDOS_WEB_ACTIVOS: "true" }).PEDIDOS_WEB_ACTIVOS).toBe(true);
    expect(() => leerEntorno({ ...valido, PEDIDOS_WEB_ACTIVOS: "si" })).toThrow(
      /PEDIDOS_WEB_ACTIVOS/,
    );
  });
});
