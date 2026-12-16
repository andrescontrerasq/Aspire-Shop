import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { crearSimulador } from "@/correo/enviador";
import { crearConexion } from "@/db/cliente";
import { CABECERA_IP, crearAuth } from "./auth";
import { consentimientoVigente, contextoDeRegistro } from "./consentimientos";
import type { ConfigCuentas } from "./configuracion";

// Integración contra PostgreSQL real (ADR 0001): `pnpm db:up` y `pnpm db:migrate` antes. Se llama al
// manejador de la biblioteca con solicitudes HTTP reales, como lo hará la ruta de Next.
const { db, cerrar } = crearConexion(process.env.DATABASE_URL ?? "");

const SITIO = "https://tienda.test";
const CONTRASENA = "camino al estadio nacional";

function montar(produccion = false) {
  const enviador = crearSimulador();
  const config: ConfigCuentas = {
    secreto: "t".repeat(48),
    urlSitio: SITIO,
    produccion,
    proxiesConfiables: 1,
    enviador,
  };
  return { auth: crearAuth(config, db), enviador };
}

let contadorIp = 0;
const nuevaIp = () => `10.0.${Math.floor(++contadorIp / 250)}.${contadorIp % 250}`;

async function post(
  auth: ReturnType<typeof montar>["auth"],
  ruta: string,
  cuerpo: unknown,
  opciones: { ip?: string; cookie?: string } = {},
) {
  return auth.handler(
    new Request(`${SITIO}/api/auth${ruta}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: SITIO,
        [CABECERA_IP]: opciones.ip ?? nuevaIp(),
        ...(opciones.cookie ? { cookie: opciones.cookie } : {}),
      },
      body: JSON.stringify(cuerpo),
    }),
  );
}

async function esperarCorreos(enviados: unknown[], cantidad: number) {
  for (let i = 0; i < 100 && enviados.length < cantidad; i++) {
    await new Promise((r) => setTimeout(r, 10));
  }
  expect(enviados.length).toBeGreaterThanOrEqual(cantidad);
}

const enlaceDe = (texto: string) => /https?:\/\/\S+/.exec(texto)?.[0] ?? "";
const cookieDe = (r: Response) =>
  r.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");

async function registrar(
  ctx: ReturnType<typeof montar>,
  correo = "ana@example.com",
  contrasena = CONTRASENA,
  aceptaContacto = false,
) {
  // Como lo hace la acción de registro: el consentimiento viaja en el contexto de la solicitud.
  return contextoDeRegistro.run({ aceptaContacto }, () =>
    post(ctx.auth, "/sign-up/email", {
      name: "Ana Pérez",
      email: correo,
      password: contrasena,
      callbackURL: "/cuenta",
    }),
  );
}

async function verificarCorreo(ctx: ReturnType<typeof montar>, indice = 0) {
  await esperarCorreos(ctx.enviador.enviados, indice + 1);
  const enlace = enlaceDe(ctx.enviador.enviados[indice]!.texto);
  const r = await ctx.auth.handler(new Request(enlace, { headers: { [CABECERA_IP]: nuevaIp() } }));
  expect([200, 302]).toContain(r.status);
}

beforeEach(async () => {
  await db.execute(
    sql`truncate table clientes_web, verificaciones, limites_auth, consentimientos cascade`,
  );
});
afterAll(async () => {
  await cerrar();
});

describe("registro y verificación de correo", () => {
  it("registrar envía el enlace de verificación y no abre sesión", async () => {
    const ctx = montar();
    const r = await registrar(ctx);
    expect(r.status).toBe(200);
    expect(r.headers.getSetCookie()).toHaveLength(0);
    await esperarCorreos(ctx.enviador.enviados, 1);
    expect(ctx.enviador.enviados[0]!.asunto).toMatch(/Confirma tu correo/);
    expect(ctx.enviador.enviados[0]!.texto).not.toContain(CONTRASENA);
  });

  it("no deja ingresar hasta verificar el correo y luego sí", async () => {
    const ctx = montar();
    await registrar(ctx);
    const antes = await post(ctx.auth, "/sign-in/email", {
      email: "ana@example.com",
      password: CONTRASENA,
    });
    expect(antes.status).toBe(403);
    expect(antes.headers.getSetCookie()).toHaveLength(0);

    await verificarCorreo(ctx);
    const despues = await post(ctx.auth, "/sign-in/email", {
      email: "ana@example.com",
      password: CONTRASENA,
    });
    expect(despues.status).toBe(200);
    expect(despues.headers.getSetCookie().length).toBeGreaterThan(0);
  });

  it("reusar el enlace de verificación no abre sesión ni cambia nada", async () => {
    const ctx = montar();
    await registrar(ctx);
    await esperarCorreos(ctx.enviador.enviados, 1);
    const enlace = enlaceDe(ctx.enviador.enviados[0]!.texto);
    for (let i = 0; i < 2; i++) {
      const r = await ctx.auth.handler(
        new Request(enlace, { headers: { [CABECERA_IP]: nuevaIp() } }),
      );
      expect([200, 302]).toContain(r.status);
      expect(r.headers.getSetCookie()).toHaveLength(0);
    }
    const filas = await db.execute<{ verificado: boolean }>(
      sql`select correo_verificado as verificado from clientes_web`,
    );
    expect(filas[0]!.verificado).toBe(true);
    const sesiones = await db.execute(sql`select count(*)::int as n from sesiones_web`);
    expect(sesiones[0]!.n).toBe(0);
  });

  it("rechaza contraseñas que no cumplen la política, aunque se llame directo", async () => {
    const ctx = montar();
    for (const mala of ["corta", "1234567890", "ana@example.com"]) {
      const r = await registrar(ctx, "ana@example.com", mala);
      expect(r.status).toBe(400);
    }
    const filas = await db.execute(sql`select count(*)::int as n from clientes_web`);
    expect(filas[0]!.n).toBe(0);
  });

  it("el id de la cuenta es un UUID v7 que genera la base, igual en su sesión y su acceso", async () => {
    const ctx = montar();
    await registrar(ctx);
    await verificarCorreo(ctx);
    await post(ctx.auth, "/sign-in/email", { email: "ana@example.com", password: CONTRASENA });
    const filas = await db.execute<{ id: string; version: number; sesion: string; acceso: string }>(
      sql`select c.id, uuid_extract_version(c.id) as version, s.cliente_id as sesion, a.cliente_id as acceso
          from clientes_web c join sesiones_web s on s.cliente_id = c.id join cuentas_acceso a on a.cliente_id = c.id`,
    );
    expect(filas).toHaveLength(1);
    expect(filas[0]!.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(filas[0]!.version).toBe(7);
    expect(filas[0]!.sesion).toBe(filas[0]!.id);
    expect(filas[0]!.acceso).toBe(filas[0]!.id);
  });

  it("guarda la contraseña como hash, nunca en claro", async () => {
    const ctx = montar();
    await registrar(ctx);
    const filas = await db.execute<{ clave_hash: string }>(
      sql`select clave_hash from cuentas_acceso`,
    );
    expect(filas[0]!.clave_hash).toBeTruthy();
    expect(filas[0]!.clave_hash).not.toContain(CONTRASENA);
  });
});

describe("no revela si una cuenta existe", () => {
  it("registrar un correo que ya tiene cuenta responde igual y avisa al dueño", async () => {
    const ctx = montar();
    const nuevo = await registrar(ctx, "ana@example.com");
    await verificarCorreo(ctx);
    const repetido = await registrar(ctx, "ana@example.com");
    const otro = await registrar(ctx, "luis@example.com");

    expect(repetido.status).toBe(nuevo.status);
    expect(repetido.status).toBe(otro.status);
    expect(Object.keys((await repetido.json()) as object).sort()).toEqual(
      Object.keys((await otro.json()) as object).sort(),
    );
    await esperarCorreos(ctx.enviador.enviados, 3);
    expect(ctx.enviador.enviados.some((m) => m.asunto.includes("Ya tienes una cuenta"))).toBe(true);
    const filas = await db.execute(
      sql`select count(*)::int as n from clientes_web where correo = 'ana@example.com'`,
    );
    expect(filas[0]!.n).toBe(1);
  });

  it("ingresar con correo inexistente o con contraseña errónea da la misma respuesta", async () => {
    const ctx = montar();
    await registrar(ctx);
    await verificarCorreo(ctx);
    const claveMala = await post(ctx.auth, "/sign-in/email", {
      email: "ana@example.com",
      password: "otra clave larga",
    });
    const noExiste = await post(ctx.auth, "/sign-in/email", {
      email: "nadie@example.com",
      password: "otra clave larga",
    });
    expect(claveMala.status).toBe(401);
    expect(noExiste.status).toBe(claveMala.status);
    expect(await noExiste.json()).toEqual(await claveMala.json());
  });

  it("pedir recuperación responde igual exista o no el correo", async () => {
    const ctx = montar();
    await registrar(ctx);
    await verificarCorreo(ctx);
    const existe = await post(ctx.auth, "/request-password-reset", {
      email: "ana@example.com",
      redirectTo: "/cuenta/nueva-contrasena",
    });
    const noExiste = await post(ctx.auth, "/request-password-reset", {
      email: "nadie@example.com",
      redirectTo: "/cuenta/nueva-contrasena",
    });
    expect(noExiste.status).toBe(existe.status);
    expect(await noExiste.json()).toEqual(await existe.json());
  });
});

describe("sesión", () => {
  it("la cookie es HttpOnly y SameSite=Lax; en producción además Secure", async () => {
    for (const produccion of [false, true]) {
      await db.execute(sql`truncate table clientes_web, verificaciones, limites_auth cascade`);
      const ctx = montar(produccion);
      await registrar(ctx);
      await verificarCorreo(ctx);
      const r = await post(ctx.auth, "/sign-in/email", {
        email: "ana@example.com",
        password: CONTRASENA,
      });
      const sesion = r.headers.getSetCookie().find((c) => c.includes("session_token"))!;
      expect(sesion).toMatch(/HttpOnly/i);
      expect(sesion).toMatch(/SameSite=Lax/i);
      expect(/;\s*Secure/i.test(sesion)).toBe(produccion);
      if (produccion) expect(sesion).toMatch(/^__Secure-/);
    }
  });

  it("cada ingreso crea una sesión nueva (rota) y cerrar sesión la borra en el servidor", async () => {
    const ctx = montar();
    await registrar(ctx);
    await verificarCorreo(ctx);
    const a = await post(ctx.auth, "/sign-in/email", {
      email: "ana@example.com",
      password: CONTRASENA,
    });
    const b = await post(ctx.auth, "/sign-in/email", {
      email: "ana@example.com",
      password: CONTRASENA,
    });
    expect(cookieDe(a)).not.toBe(cookieDe(b));
    const antes = await db.execute(sql`select count(*)::int as n from sesiones_web`);
    expect(antes[0]!.n).toBe(2);

    const salir = await post(ctx.auth, "/sign-out", {}, { cookie: cookieDe(a) });
    expect(salir.status).toBe(200);
    const despues = await db.execute(sql`select count(*)::int as n from sesiones_web`);
    expect(despues[0]!.n).toBe(1);
  });
});

describe("recuperación de contraseña", () => {
  it("cambia la contraseña con un enlace de un solo uso y cierra las demás sesiones", async () => {
    const ctx = montar();
    await registrar(ctx);
    await verificarCorreo(ctx);
    await post(ctx.auth, "/sign-in/email", { email: "ana@example.com", password: CONTRASENA });

    await post(ctx.auth, "/request-password-reset", {
      email: "ana@example.com",
      redirectTo: "/cuenta/nueva-contrasena",
    });
    await esperarCorreos(ctx.enviador.enviados, 2);
    const correo = ctx.enviador.enviados.find((m) => m.asunto.includes("Restablece"))!;
    const token = /reset-password\/([^?\s]+)/.exec(correo.texto)![1]!;

    const nueva = "otra frase bien larga 2026";
    const cambio = await post(ctx.auth, "/reset-password", { newPassword: nueva, token });
    expect(cambio.status).toBe(200);

    const sesiones = await db.execute(sql`select count(*)::int as n from sesiones_web`);
    expect(sesiones[0]!.n).toBe(0);
    const vieja = await post(ctx.auth, "/sign-in/email", {
      email: "ana@example.com",
      password: CONTRASENA,
    });
    expect(vieja.status).toBe(401);
    const buena = await post(ctx.auth, "/sign-in/email", {
      email: "ana@example.com",
      password: nueva,
    });
    expect(buena.status).toBe(200);

    const otraVez = await post(ctx.auth, "/reset-password", {
      newPassword: "una tercera frase larga",
      token,
    });
    expect(otraVez.status).toBe(400);
  });

  it("aplica la política de contraseña también al restablecer", async () => {
    const ctx = montar();
    await registrar(ctx);
    await verificarCorreo(ctx);
    await post(ctx.auth, "/request-password-reset", {
      email: "ana@example.com",
      redirectTo: "/cuenta/nueva-contrasena",
    });
    await esperarCorreos(ctx.enviador.enviados, 2);
    const token = /reset-password\/([^?\s]+)/.exec(ctx.enviador.enviados[1]!.texto)![1]!;
    const r = await post(ctx.auth, "/reset-password", { newPassword: "1234567890", token });
    expect(r.status).toBe(400);
  });
});

describe("límites de intentos", () => {
  it("limita los ingresos por correo aunque cambie la IP", async () => {
    const ctx = montar();
    await registrar(ctx);
    await verificarCorreo(ctx);
    const estados: number[] = [];
    for (let i = 0; i < 12; i++) {
      const r = await post(ctx.auth, "/sign-in/email", {
        email: "ana@example.com",
        password: "clave equivocada larga",
      });
      estados.push(r.status);
    }
    expect(estados.slice(0, 5).every((s) => s === 401)).toBe(true);
    expect(estados).toContain(429);
  });

  it("limita los ingresos por IP aunque cambie el correo", async () => {
    const ctx = montar();
    const ip = nuevaIp();
    const estados: number[] = [];
    for (let i = 0; i < 8; i++) {
      const r = await post(
        ctx.auth,
        "/sign-in/email",
        { email: `x${i}@example.com`, password: "clave equivocada larga" },
        { ip },
      );
      estados.push(r.status);
    }
    expect(estados[0]).toBe(401);
    expect(estados).toContain(429);
  });

  it("la tabla de límites no guarda correos en claro", async () => {
    const ctx = montar();
    await post(ctx.auth, "/sign-in/email", {
      email: "secreto@example.com",
      password: "clave equivocada larga",
    });
    const filas = await db.execute<{ clave: string }>(sql`select clave from limites_auth`);
    expect(filas.length).toBeGreaterThan(0);
    expect(filas.every((f) => !f.clave.includes("secreto@example.com"))).toBe(true);
  });
});

describe("consentimientos al registrarse", () => {
  async function idDe(correo: string) {
    const filas = await db.execute<{ id: string }>(
      sql`select id from clientes_web where correo = ${correo}`,
    );
    return filas[0]!.id;
  }
  const contar = async (consulta: ReturnType<typeof sql>) =>
    Number((await db.execute<{ n: number }>(consulta))[0]!.n);

  it("guarda la privacidad aceptada y el contacto comercial en falso por defecto", async () => {
    const ctx = montar();
    await registrar(ctx);
    const id = await idDe("ana@example.com");
    expect(await consentimientoVigente(db, id, "privacidad")).toBe(true);
    expect(await consentimientoVigente(db, id, "contacto_comercial")).toBe(false);
    const filas = await db.execute<{ version_texto: string }>(
      sql`select version_texto from consentimientos where cliente_id = ${id}`,
    );
    expect(filas).toHaveLength(2);
    expect(filas[0]!.version_texto).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("guarda el contacto comercial cuando se marcó", async () => {
    const ctx = montar();
    await registrar(ctx, "ana@example.com", CONTRASENA, true);
    const id = await idDe("ana@example.com");
    expect(await consentimientoVigente(db, id, "contacto_comercial")).toBe(true);
  });

  it("la revocación es una fila nueva y la vigente es la más reciente", async () => {
    const ctx = montar();
    await registrar(ctx, "ana@example.com", CONTRASENA, true);
    const id = await idDe("ana@example.com");
    await db.execute(
      sql`insert into consentimientos (cliente_id, finalidad, otorgado, version_texto, creado_en)
        values (${id}, 'contacto_comercial', false, '2026-12-09', now() + interval '1 minute')`,
    );
    expect(await consentimientoVigente(db, id, "contacto_comercial")).toBe(false);
    expect(
      await contar(
        sql`select count(*)::int as n from consentimientos where cliente_id = ${id} and finalidad = 'contacto_comercial'`,
      ),
    ).toBe(2);
  });

  it("sin el contexto del registro no se crea ninguna cuenta", async () => {
    const ctx = montar();
    // Better Auth responde 200 con un usuario sintético (no revela nada); lo que importa es que no
    // se crea la cuenta ni se envía correo.
    await post(ctx.auth, "/sign-up/email", {
      name: "Ana Pérez",
      email: "ana@example.com",
      password: CONTRASENA,
    });
    expect(ctx.enviador.enviados).toHaveLength(0);
    expect(await contar(sql`select count(*)::int as n from clientes_web`)).toBe(0);
  });

  it("si no se puede guardar el consentimiento, no queda una cuenta sin él", async () => {
    const ctx = montar();
    await db.execute(sql`alter table consentimientos rename to consentimientos_x`);
    try {
      await registrar(ctx);
    } finally {
      await db.execute(sql`alter table consentimientos_x rename to consentimientos`);
    }
    expect(await contar(sql`select count(*)::int as n from clientes_web`)).toBe(0);
  });
});

describe("eliminar la cuenta", () => {
  it("con la contraseña correcta borra la cuenta y todos sus datos; con otra, no", async () => {
    const ctx = montar();
    await registrar(ctx);
    await verificarCorreo(ctx);
    const ingreso = await post(ctx.auth, "/sign-in/email", {
      email: "ana@example.com",
      password: CONTRASENA,
    });
    const cabeceras = new Headers({ cookie: cookieDe(ingreso), [CABECERA_IP]: nuevaIp() });

    await expect(
      ctx.auth.api.deleteUser({ headers: cabeceras, body: { password: "otra clave equivocada" } }),
    ).rejects.toThrow();
    const sigue = await db.execute(sql`select count(*)::int as n from clientes_web`);
    expect(sigue[0]!.n).toBe(1);

    await ctx.auth.api.deleteUser({ headers: cabeceras, body: { password: CONTRASENA } });
    for (const tabla of ["clientes_web", "sesiones_web", "cuentas_acceso", "consentimientos"]) {
      const r = await db.execute<{ n: number }>(sql.raw(`select count(*)::int as n from ${tabla}`));
      expect(r[0]!.n).toBe(0);
    }
    const otraVez = await post(ctx.auth, "/sign-in/email", {
      email: "ana@example.com",
      password: CONTRASENA,
    });
    expect(otraVez.status).toBe(401);
  });
});
