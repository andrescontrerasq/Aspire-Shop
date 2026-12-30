import { describe, expect, it } from "vitest";
import { crearClienteErp, ErrorErp, type SolicitudPedido } from "./cliente-erp";

const TOKEN = "asp_token-de-prueba-que-no-es-real-0123456789";
const URL_ERP = "http://localhost:3200/";

type Llamada = { url: string; init: RequestInit };

function fetchFalso(respuestas: Array<Response | Error>) {
  const llamadas: Llamada[] = [];
  const fn = ((url: string, init: RequestInit) => {
    llamadas.push({ url, init });
    const siguiente = respuestas.shift();
    if (!siguiente) return Promise.reject(new Error("sin más respuestas"));
    if (siguiente instanceof Error) return Promise.reject(siguiente);
    return Promise.resolve(siguiente);
  }) as unknown as typeof fetch;
  return { fn, llamadas };
}

const json = (cuerpo: unknown, status = 200, cabeceras: Record<string, string> = {}) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { "content-type": "application/json", ...cabeceras },
  });

function cliente(respuestas: Array<Response | Error>) {
  const falso = fetchFalso(respuestas);
  const esperas: number[] = [];
  const c = crearClienteErp({
    url: URL_ERP,
    token: TOKEN,
    fetch: falso.fn,
    esperar: (ms) => {
      esperas.push(ms);
      return Promise.resolve();
    },
  });
  return { c, llamadas: falso.llamadas, esperas };
}

describe("pagina", () => {
  it("pide la instantánea con el token, el límite y el cursor", async () => {
    const { c, llamadas } = cliente([json({ items: [], siguiente: null })]);
    await expect(c.pagina("120")).resolves.toEqual({ items: [], siguiente: null });
    expect(llamadas[0]?.url).toBe(
      "http://localhost:3200/v1/catalogo/instantanea?limite=500&cursor=120",
    );
    const cabeceras = llamadas[0]?.init.headers as Record<string, string>;
    expect(cabeceras["authorization"]).toBe(`Bearer ${TOKEN}`);
    expect(llamadas[0]?.init.redirect).toBe("error");
  });

  it("sin cursor en la primera página", async () => {
    const { c, llamadas } = cliente([json({ items: [], siguiente: null })]);
    await c.pagina(null);
    expect(llamadas[0]?.url).not.toContain("cursor");
  });

  it("rechaza una página que no cumple el contrato (por ejemplo, con costo)", async () => {
    const { c } = cliente([json({ items: [], siguiente: null, costo: "10.00" })]);
    await expect(c.pagina(null)).rejects.toThrow(ErrorErp);
  });

  it("ante un 429 espera lo que dice retry-after y vuelve a pedir", async () => {
    const { c, esperas, llamadas } = cliente([
      json({ error: "limite_excedido", mensaje: "x" }, 429, { "retry-after": "7" }),
      json({ items: [], siguiente: null }),
    ]);
    await c.pagina(null);
    expect(esperas).toEqual([7_000]);
    expect(llamadas).toHaveLength(2);
  });

  it("reintenta errores de red y 5xx, y se rinde al cuarto intento", async () => {
    const { c, esperas } = cliente([
      new Error("ECONNREFUSED"),
      json({}, 503),
      json({}, 502),
      json({}, 500),
    ]);
    const error = await c.pagina(null).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ErrorErp);
    expect((error as ErrorErp).estado).toBe(500);
    expect(esperas).toHaveLength(3);
  });

  it("un 401 no se reintenta y el error no lleva el token ni la URL", async () => {
    const { c, llamadas } = cliente([json({ error: "no_autorizado", mensaje: "x" }, 401)]);
    const error = (await c.pagina(null).catch((e: unknown) => e)) as ErrorErp;
    expect(error.estado).toBe(401);
    expect(error.reintentable).toBe(false);
    expect(error.message).not.toContain(TOKEN);
    expect(error.message).not.toContain("localhost");
    expect(llamadas).toHaveLength(1);
  });
});

describe("informar", () => {
  const informe = {
    fecha: "2026-12-10",
    corrio_en: "2026-12-10T08:00:00.000Z",
    diferencias: { producto: 1, precio: 2, disponibilidad: 0, tarifa_envio: 0 },
  };

  it("manda el informe y valida la respuesta", async () => {
    const id = "3e1c6f4b-5a7d-4c9e-8f4a-0b8d6e5f4a3b";
    const { c, llamadas } = cliente([json({ id, estado: "registrado" }, 201)]);
    await expect(c.informar(informe)).resolves.toEqual({ id, estado: "registrado" });
    expect(llamadas[0]?.url).toBe("http://localhost:3200/v1/reconciliacion");
    expect(llamadas[0]?.init.method).toBe("POST");
    expect(JSON.parse(llamadas[0]?.init.body as string)).toEqual(informe);
  });

  it("un reintento tras un corte de red es seguro: el ERP responde ya_registrado", async () => {
    const id = "3e1c6f4b-5a7d-4c9e-8f4a-0b8d6e5f4a3b";
    const { c } = cliente([new Error("socket hang up"), json({ id, estado: "ya_registrado" })]);
    await expect(c.informar(informe)).resolves.toMatchObject({ estado: "ya_registrado" });
  });

  it("no manda un informe con datos de más", async () => {
    const { c, llamadas } = cliente([]);
    await expect(c.informar({ ...informe, ids: ["x"] } as typeof informe)).rejects.toThrow();
    expect(llamadas).toHaveLength(0);
  });
});

const SKU = "3e1c6f4b-5a7d-4c9e-8f4a-0b8d6e5f4a3b";

describe("consultarDisponibilidad", () => {
  const solicitud = { lineas: [{ sku_id: SKU, cantidad: 2 }] };
  const respuesta = {
    lineas: [{ sku_id: SKU, precio: "59.90", nivel: "disponible" }],
    cabe_en_un_almacen: true,
    recojo: [{ local_id: "0197a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b", disponible: true }],
  };

  it("manda las líneas (y el cupón) y valida la respuesta", async () => {
    const { c, llamadas } = cliente([json(respuesta)]);
    const resultado = await c.consultarDisponibilidad({ ...solicitud, cupon: "VERANO10" });
    expect(resultado).toEqual({ ok: true, datos: respuesta });
    expect(llamadas[0]?.url).toBe("http://localhost:3200/v1/disponibilidad");
    expect(llamadas[0]?.init.method).toBe("POST");
    expect(JSON.parse(llamadas[0]?.init.body as string)).toEqual({
      ...solicitud,
      cupon: "VERANO10",
    });
  });

  it("no manda una solicitud inválida (documento sin cupón)", async () => {
    const { c, llamadas } = cliente([]);
    await expect(
      c.consultarDisponibilidad({
        ...solicitud,
        documento: { tipo_documento: "dni", numero_documento: "40123456" },
      }),
    ).rejects.toThrow();
    expect(llamadas).toHaveLength(0);
  });

  it("un cupón inválido es un resultado de negocio, no una falla", async () => {
    const error = {
      error: "cupon_invalido",
      mensaje: "Este cupón ya venció",
      detalle: { motivo: "vencido" },
    };
    const { c, llamadas } = cliente([json(error, 422)]);
    const resultado = await c.consultarDisponibilidad({ ...solicitud, cupon: "ENERO" });
    expect(resultado).toEqual({ ok: false, error });
    expect(llamadas).toHaveLength(1);
  });

  it("rechaza una respuesta que no cumple el contrato (por ejemplo, con costo)", async () => {
    const { c } = cliente([json({ ...respuesta, costo: "10.00" })]);
    await expect(c.consultarDisponibilidad(solicitud)).rejects.toThrow(ErrorErp);
  });

  it("un 401 sigue siendo una falla técnica, no un resultado de negocio", async () => {
    const { c } = cliente([json({ error: "no_autorizado", mensaje: "x" }, 401)]);
    const error = (await c.consultarDisponibilidad(solicitud).catch((e: unknown) => e)) as ErrorErp;
    expect(error).toBeInstanceOf(ErrorErp);
    expect(error.estado).toBe(401);
  });

  it("un 4xx sin cuerpo del contrato también es una falla técnica", async () => {
    const { c } = cliente([new Response("<html>", { status: 422 })]);
    await expect(c.consultarDisponibilidad(solicitud)).rejects.toThrow(ErrorErp);
  });
});

describe("cotizarEnvio", () => {
  const cotizacion = {
    envio: "10.00",
    motivo: "tarifa",
    plazo: { dias_min: 1, dias_max: 2, texto: "1 a 2 días hábiles" },
  };

  it("cotiza un despacho por ubigeo", async () => {
    const { c, llamadas } = cliente([json(cotizacion)]);
    const solicitud = { entrega: "despacho", ubigeo: "150122", total_productos: "120.00" } as const;
    await expect(c.cotizarEnvio(solicitud)).resolves.toEqual({ ok: true, datos: cotizacion });
    expect(llamadas[0]?.url).toBe("http://localhost:3200/v1/envio/cotizacion");
    expect(JSON.parse(llamadas[0]?.init.body as string)).toEqual(solicitud);
  });

  it("cotiza el recojo en tienda", async () => {
    const recojo = { envio: "0.00", motivo: "recojo", plazo: null };
    const { c } = cliente([json(recojo)]);
    await expect(c.cotizarEnvio({ entrega: "recojo", total_productos: "120.00" })).resolves.toEqual(
      { ok: true, datos: recojo },
    );
  });

  it("un destino sin cobertura es un resultado de negocio", async () => {
    const error = { error: "envio_sin_cobertura", mensaje: "No despachamos a ese destino" };
    const { c } = cliente([json(error, 422)]);
    await expect(
      c.cotizarEnvio({ entrega: "despacho", ubigeo: "010101", total_productos: "50.00" }),
    ).resolves.toEqual({ ok: false, error });
  });

  it("no manda un ubigeo mal formado", async () => {
    const { c, llamadas } = cliente([]);
    await expect(
      c.cotizarEnvio({ entrega: "despacho", ubigeo: "Miraflores", total_productos: "50.00" }),
    ).rejects.toThrow();
    expect(llamadas).toHaveLength(0);
  });
});

const CLAVE = "0b8d6e5f-4a3b-4c9e-8f4a-3e1c6f4b5a7d";

describe("localesDeRecojo", () => {
  const local = {
    id: "0197a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b",
    nombre: "Tienda de prueba",
    direccion: "Av. de Prueba 123",
    ubigeo: "150122",
    horario: null,
  };

  it("trae las tiendas en el orden del ERP", async () => {
    const { c, llamadas } = cliente([json({ locales: [local] })]);
    await expect(c.localesDeRecojo()).resolves.toEqual([local]);
    expect(llamadas[0]?.url).toBe("http://localhost:3200/v1/locales");
    expect(llamadas[0]?.init.method).toBe("GET");
  });

  it("rechaza una respuesta con campos de más", async () => {
    const { c } = cliente([json({ locales: [{ ...local, stock: 3 }] })]);
    await expect(c.localesDeRecojo()).rejects.toBeInstanceOf(ErrorErp);
  });
});

describe("crearPedido", () => {
  const solicitud: SolicitudPedido = {
    pedido_tienda_id: "7a1c6f4b-5a7d-4c9e-8f4a-0b8d6e5f4a3b",
    lineas: [{ sku_id: SKU, cantidad: 1, precio_unitario_esperado: "199.90" }],
    cliente: {
      tipo_documento: "dni",
      numero_documento: "40123456",
      nombre: "Persona de Prueba",
      correo: "prueba@ejemplo.test",
      telefono: "987654321",
      cliente_web_id: "0192f0c1-2b3a-7c4d-8e5f-6a7b8c9d0e1f",
      consentimiento: { aceptado: true, en: "2026-12-25T15:00:00.000Z" },
    },
    comprobante: { tipo: "boleta" },
    entrega: { tipo: "despacho", direccion: "Av. de Prueba 123", ubigeo: "150122" },
    costo_envio_esperado: "0.00",
    total_esperado: "199.90",
  };
  const creado = {
    pedido_id: "PW-000001",
    vence_en: "2026-12-25T15:30:00.000Z",
    lineas: [
      {
        sku_id: SKU,
        cantidad: 1,
        precio_unitario: "199.90",
        descuento: "0.00",
        total: "199.90",
        participa_cupon: false,
      },
    ],
    descuento: "0.00",
    envio: "0.00",
    motivo_envio: "monto",
    cupon_aplicado: false,
    total: "199.90",
  };
  const clavesDe = (llamadas: Llamada[]) =>
    llamadas.map((l) => (l.init.headers as Record<string, string>)["idempotency-key"]);

  it("manda el pedido con la clave de idempotencia y valida la respuesta", async () => {
    const { c, llamadas } = cliente([json(creado, 201)]);
    await expect(c.crearPedido(solicitud, CLAVE)).resolves.toEqual({ ok: true, datos: creado });
    expect(llamadas[0]?.url).toBe("http://localhost:3200/v1/pedidos");
    expect(llamadas[0]?.init.method).toBe("POST");
    expect(clavesDe(llamadas)).toEqual([CLAVE]);
    expect(JSON.parse(llamadas[0]?.init.body as string)).toEqual(solicitud);
  });

  it("reintenta una falla de red o un 5xx con la misma clave y el mismo cuerpo", async () => {
    const { c, llamadas } = cliente([
      new Error("socket hang up"),
      json({}, 503),
      json(creado, 201),
    ]);
    await expect(c.crearPedido(solicitud, CLAVE)).resolves.toMatchObject({ ok: true });
    expect(clavesDe(llamadas)).toEqual([CLAVE, CLAVE, CLAVE]);
    expect(new Set(llamadas.map((l) => l.init.body)).size).toBe(1);
  });

  it.each([
    [409, { error: "sin_stock", mensaje: "No hay stock suficiente" }],
    [409, { error: "sin_almacen_unico", mensaje: "Se envían por separado" }],
    [
      409,
      {
        error: "precio_cambio",
        mensaje: "Cambió el precio",
        detalle: {
          lineas: [{ sku_id: SKU, precio_unitario: "209.90" }],
          envio: "0.00",
          total: "209.90",
        },
      },
    ],
    [409, { error: "pedido_ya_existe", mensaje: "x", detalle: { pedido_id: "PW-000001" } }],
    [422, { error: "cupon_invalido", mensaje: "Este cupón ya venció" }],
    [422, { error: "envio_sin_cobertura", mensaje: "Sin envíos ahí" }],
    [422, { error: "sku_no_disponible", mensaje: "Ya no está disponible" }],
    [422, { error: "clave_reutilizada", mensaje: "x" }],
    [422, { error: "solicitud_invalida", mensaje: "Ese local no admite recojo." }],
  ])("un %i de negocio es un resultado y no se reintenta: %o", async (estado, error) => {
    const { c, llamadas } = cliente([json(error, estado)]);
    await expect(c.crearPedido(solicitud, CLAVE)).resolves.toEqual({ ok: false, error });
    expect(llamadas).toHaveLength(1);
  });

  it("no manda nada con una clave que no es UUID ni con un pedido inválido", async () => {
    const { c, llamadas } = cliente([]);
    await expect(c.crearPedido(solicitud, "intento-1")).rejects.toThrow();
    await expect(c.crearPedido({ ...solicitud, total_esperado: "199.9" }, CLAVE)).rejects.toThrow();
    expect(llamadas).toHaveLength(0);
  });

  it("rechaza una respuesta que no cumple el contrato y no deja datos en el error", async () => {
    const { c } = cliente([json({ ...creado, costo: "10.00" }, 201)]);
    const error = (await c.crearPedido(solicitud, CLAVE).catch((e: unknown) => e)) as ErrorErp;
    expect(error).toBeInstanceOf(ErrorErp);
    expect(error.message).not.toContain("40123456");
  });
});

describe("cancelarPedido", () => {
  const cancelado = { pedido_id: "PW-000001", estado: "cancelado" };

  it("cancela con el motivo", async () => {
    const { c, llamadas } = cliente([json(cancelado)]);
    await expect(c.cancelarPedido("PW-000001", "abandono")).resolves.toEqual({
      ok: true,
      datos: cancelado,
    });
    expect(llamadas[0]?.url).toBe("http://localhost:3200/v1/pedidos/PW-000001/cancelar");
    expect(JSON.parse(llamadas[0]?.init.body as string)).toEqual({ motivo: "abandono" });
  });

  it("un pedido pagado es un resultado de negocio", async () => {
    const error = { error: "pedido_pagado", mensaje: "Este pedido ya se pagó" };
    const { c } = cliente([json(error, 409)]);
    await expect(c.cancelarPedido("PW-000001", "pago_rechazado")).resolves.toEqual({
      ok: false,
      error,
    });
  });

  it("no arma la ruta con un número que no es de pedido web", async () => {
    const { c, llamadas } = cliente([]);
    await expect(c.cancelarPedido("../reconciliacion", "abandono")).rejects.toThrow();
    expect(llamadas).toHaveLength(0);
  });
});

describe("pago del pedido web", () => {
  const formulario = { form_token: "tok", llave_publica: "llave", monto: "289.80" };
  const firmado = { "kr-answer": '{"orderStatus":"PAID"}', "kr-hash": "a".repeat(64) };

  it("pide el formulario sin mandar monto ni cuerpo", async () => {
    const { c, llamadas } = cliente([json(formulario)]);
    await expect(c.pedirFormularioPago("PW-000001")).resolves.toEqual({
      ok: true,
      datos: formulario,
    });
    expect(llamadas[0]?.url).toBe("http://localhost:3200/v1/pedidos/PW-000001/pago");
    expect(llamadas[0]?.init.method).toBe("POST");
    expect(llamadas[0]?.init.body).toBeUndefined();
  });

  it.each(["pedido_vencido", "pedido_cancelado", "pedido_pagado", "pago_recibido"])(
    "%s al pedir el formulario es un resultado de negocio",
    async (codigo) => {
      const error = { error: codigo, mensaje: "m" };
      const { c } = cliente([json(error, 409)]);
      await expect(c.pedirFormularioPago("PW-000001")).resolves.toEqual({ ok: false, error });
    },
  );

  it("reenvía la respuesta firmada tal cual", async () => {
    const { c, llamadas } = cliente([json({ estado: "procesando" })]);
    await expect(c.confirmarPago("PW-000001", firmado)).resolves.toEqual({
      ok: true,
      datos: { estado: "procesando" },
    });
    expect(llamadas[0]?.url).toBe("http://localhost:3200/v1/pedidos/PW-000001/pago/confirmar");
    expect(JSON.parse(llamadas[0]?.init.body as string)).toEqual(firmado);
  });

  it("firma inválida es un resultado de negocio", async () => {
    const error = { error: "firma_invalida", mensaje: "m" };
    const { c } = cliente([json(error, 422)]);
    await expect(c.confirmarPago("PW-000001", firmado)).resolves.toEqual({ ok: false, error });
  });

  it("consulta el estado con el comprobante", async () => {
    const estado = { numero: "PW-000001", estado: "pagado", comprobante: "B004-00000001" };
    const { c, llamadas } = cliente([json(estado)]);
    await expect(c.consultarPedido("PW-000001")).resolves.toEqual(estado);
    expect(llamadas[0]?.url).toBe("http://localhost:3200/v1/pedidos/PW-000001");
    expect(llamadas[0]?.init.method).toBe("GET");
  });

  it("acepta el estado con lo que el ERP dice del cobro", async () => {
    const estado = { numero: "PW-000001", estado: "vencido", pago: { estado: "en_revision" } };
    const { c } = cliente([json(estado)]);
    await expect(c.consultarPedido("PW-000001")).resolves.toEqual(estado);
  });

  it("rechaza un estado de otro pedido o fuera del contrato", async () => {
    for (const cuerpo of [
      { numero: "PW-000002", estado: "pagado" },
      { numero: "PW-000001", estado: "pagado", total: "289.80" },
    ]) {
      const { c } = cliente([json(cuerpo)]);
      await expect(c.consultarPedido("PW-000001")).rejects.toBeInstanceOf(ErrorErp);
    }
  });

  it("no arma rutas con un número que no es de pedido web", async () => {
    const { c, llamadas } = cliente([]);
    await expect(c.pedirFormularioPago("../x")).rejects.toThrow();
    await expect(c.confirmarPago("../x", firmado)).rejects.toThrow();
    await expect(c.consultarPedido("../x")).rejects.toThrow();
    expect(llamadas).toHaveLength(0);
  });
});

describe("«Mis compras»", () => {
  const CUENTA = "019b0000-0000-7000-8000-000000000001";
  const verificacion = {
    cliente_web_id: CUENTA,
    tipo_documento: "dni" as const,
    numero_documento: "40123456",
  };
  const compra = {
    fecha: "2026-12-20T15:00:00.000Z",
    canal: "tienda",
    local: "Tienda 1",
    comprobante: { tipo: "boleta", numero: "B001-00000245" },
    total: "289.90",
    estado: "emitido",
    pedido: null,
    lineas: [
      {
        producto: "Zapatilla running",
        talla: "40",
        color: "Negro",
        cantidad: 1,
        precio_unitario: "289.90",
        descuento: "0.00",
        total: "289.90",
      },
    ],
    notas_credito: [],
  };

  it("pide el código con la cuenta y el documento", async () => {
    const { c, llamadas } = cliente([json({ enviado: true, correo: "a**@x.pe" })]);
    await expect(c.pedirCodigoDeCompras(verificacion)).resolves.toEqual({
      ok: true,
      datos: { enviado: true, correo: "a**@x.pe" },
    });
    expect(llamadas[0]?.url).toBe("http://localhost:3200/v1/clientes/verificacion");
    expect(JSON.parse(llamadas[0]?.init.body as string)).toEqual(verificacion);
  });

  it("confirma el código", async () => {
    const { c, llamadas } = cliente([json({ vinculado: true })]);
    await expect(c.confirmarCodigoDeCompras(CUENTA, "012345")).resolves.toEqual({
      ok: true,
      datos: { vinculado: true },
    });
    expect(llamadas[0]?.url).toBe("http://localhost:3200/v1/clientes/verificacion/confirmar");
    expect(JSON.parse(llamadas[0]?.init.body as string)).toEqual({
      cliente_web_id: CUENTA,
      codigo: "012345",
    });
  });

  it("un código incorrecto es un resultado de negocio con su motivo", async () => {
    const error = {
      error: "codigo_invalido",
      mensaje: "m",
      detalle: { motivo: "incorrecto" },
    };
    const { c } = cliente([json(error, 422)]);
    await expect(c.confirmarCodigoDeCompras(CUENTA, "012345")).resolves.toEqual({
      ok: false,
      error,
    });
  });

  // Repetir mandaría otro correo o gastaría otro intento del código.
  it.each([
    ["un corte de red", () => new Error("red")],
    ["un 500", () => json({ error: "error_interno", mensaje: "m" }, 500)],
    ["un 429", () => json({ error: "limite_excedido", mensaje: "m" }, 429, { "retry-after": "9" })],
  ])("ni pedir ni confirmar el código se reintentan tras %s", async (_caso, respuesta) => {
    for (const llamar of [
      (c: ReturnType<typeof cliente>["c"]) => c.pedirCodigoDeCompras(verificacion),
      (c: ReturnType<typeof cliente>["c"]) => c.confirmarCodigoDeCompras(CUENTA, "012345"),
    ]) {
      const { c, llamadas, esperas } = cliente([respuesta(), respuesta()]);
      await expect(llamar(c)).rejects.toBeInstanceOf(ErrorErp);
      expect(llamadas).toHaveLength(1);
      expect(esperas).toEqual([]);
    }
  });

  it("trae las compras con el cursor codificado", async () => {
    const pagina = { compras: [compra], siguiente: "b/2" };
    const { c, llamadas } = cliente([json(pagina), json(pagina)]);
    await expect(c.comprasDeCliente(CUENTA, null)).resolves.toEqual(pagina);
    await c.comprasDeCliente(CUENTA, "a&b=1");
    expect(llamadas.map((l) => l.url)).toEqual([
      `http://localhost:3200/v1/clientes/${CUENTA}/compras`,
      `http://localhost:3200/v1/clientes/${CUENTA}/compras?cursor=a%26b%3D1`,
    ]);
  });

  it("sin vínculo (404) devuelve null; otra falla sigue siendo una falla", async () => {
    const sinVinculo = cliente([json({ error: "no_encontrado", mensaje: "m" }, 404)]);
    await expect(sinVinculo.c.comprasDeCliente(CUENTA, null)).resolves.toBeNull();
    const sinPermiso = cliente([json({ error: "no_autorizado", mensaje: "m" }, 401)]);
    await expect(sinPermiso.c.comprasDeCliente(CUENTA, null)).rejects.toMatchObject({
      estado: 401,
    });
  });

  it("rechaza una compra con costo o vendedora", async () => {
    for (const extra of [{ costo: "100.00" }, { vendedor: "Rosa" }]) {
      const { c } = cliente([json({ compras: [{ ...compra, ...extra }], siguiente: null })]);
      await expect(c.comprasDeCliente(CUENTA, null)).rejects.toBeInstanceOf(ErrorErp);
    }
  });

  it("desvincula la cuenta", async () => {
    const { c, llamadas } = cliente([json({ vinculado: false })]);
    await expect(c.desvincularCompras(CUENTA)).resolves.toBeUndefined();
    expect(llamadas[0]?.url).toBe(`http://localhost:3200/v1/clientes/${CUENTA}/vinculo`);
    expect(llamadas[0]?.init.method).toBe("DELETE");
  });

  it("no llama al ERP con una cuenta o un código mal formados", async () => {
    const { c, llamadas } = cliente([]);
    await expect(c.comprasDeCliente("../x", null)).rejects.toThrow();
    await expect(c.desvincularCompras("../x")).rejects.toThrow();
    await expect(c.confirmarCodigoDeCompras(CUENTA, "12")).rejects.toThrow();
    expect(llamadas).toHaveLength(0);
  });
});

describe("puntos", () => {
  const CUENTA = "019b0000-0000-7000-8000-000000000001";
  const PEDIDO = "PW-000007";
  const saldo = {
    inscrito: "si",
    disponible: 300,
    por_liberar: 95,
    valor_disponible: "6.00",
    minimo: 100,
    multiplo: 5,
    valor_punto: "0.02",
    tope_porcentaje: 30,
    terminos: { version: "v1", parrafos: ["Ganas 1 punto por cada sol."] },
  };
  type Cliente = ReturnType<typeof cliente>["c"];

  it("PT-43: trae el saldo de la cuenta", async () => {
    const { c, llamadas } = cliente([json(saldo)]);
    await expect(c.puntosDeCliente(CUENTA)).resolves.toEqual(saldo);
    expect(llamadas[0]?.url).toBe(`http://localhost:3200/v1/clientes/${CUENTA}/puntos`);
  });

  it("PT-42: sin vínculo (404) devuelve null; otra falla sigue siendo una falla", async () => {
    const sinVinculo = cliente([json({ error: "no_encontrado", mensaje: "m" }, 404)]);
    await expect(sinVinculo.c.puntosDeCliente(CUENTA)).resolves.toBeNull();
    const sinPermiso = cliente([json({ error: "no_autorizado", mensaje: "m" }, 401)]);
    await expect(sinPermiso.c.puntosDeCliente(CUENTA)).rejects.toMatchObject({ estado: 401 });
  });

  it("rechaza un saldo con datos de más", async () => {
    const { c } = cliente([json({ ...saldo, movimientos: [] })]);
    await expect(c.puntosDeCliente(CUENTA)).rejects.toBeInstanceOf(ErrorErp);
  });

  it("PT-44: inscribe con la versión de los términos que se mostró", async () => {
    const { c, llamadas } = cliente([json({ inscrito: true })]);
    await expect(c.inscribirEnPuntos(CUENTA, "v1")).resolves.toEqual({
      ok: true,
      datos: { inscrito: true },
    });
    expect(llamadas[0]?.url).toBe(`http://localhost:3200/v1/clientes/${CUENTA}/puntos/inscripcion`);
    expect(JSON.parse(llamadas[0]?.init.body as string)).toEqual({
      acepta_terminos: true,
      terminos_version: "v1",
    });
  });

  it("PT-45: pide el código, lo confirma y quita el canje", async () => {
    const pedido = { enviado: true, correo: "a**@x.pe", puntos: 250, monto: "5.00" };
    const reservado = { puntos: 250, monto: "5.00", total_a_pagar: "105.00" };
    const { c, llamadas } = cliente([json(pedido), json(reservado), json({ quitado: true })]);
    await expect(c.pedirCodigoDeCanje(PEDIDO, CUENTA, 250)).resolves.toEqual({
      ok: true,
      datos: pedido,
    });
    await expect(c.confirmarCodigoDeCanje(PEDIDO, CUENTA, "012345")).resolves.toEqual({
      ok: true,
      datos: reservado,
    });
    await expect(c.quitarCanje(PEDIDO, CUENTA)).resolves.toEqual({
      ok: true,
      datos: { quitado: true },
    });
    const base = `http://localhost:3200/v1/pedidos/${PEDIDO}/puntos`;
    expect(llamadas.map((l) => [l.init.method, l.url])).toEqual([
      ["POST", base],
      ["POST", `${base}/confirmar`],
      ["DELETE", `${base}?cliente_web_id=${CUENTA}`],
    ]);
    expect(JSON.parse(llamadas[0]?.init.body as string)).toEqual({
      cliente_web_id: CUENTA,
      puntos: 250,
    });
    expect(JSON.parse(llamadas[1]?.init.body as string)).toEqual({
      cliente_web_id: CUENTA,
      codigo: "012345",
    });
    expect(llamadas[2]?.init.body).toBeUndefined();
  });

  it.each([
    ["puntos_tope", 422, (c: Cliente) => c.pedirCodigoDeCanje(PEDIDO, CUENTA, 250)],
    [
      "puntos_codigo_incorrecto",
      422,
      (c: Cliente) => c.confirmarCodigoDeCanje(PEDIDO, CUENTA, "012345"),
    ],
    ["pedido_no_editable", 409, (c: Cliente) => c.quitarCanje(PEDIDO, CUENTA)],
    ["puntos_terminos", 422, (c: Cliente) => c.inscribirEnPuntos(CUENTA, "v0")],
  ] as const)("%s es un resultado de negocio", async (codigo, estado, llamar) => {
    const error = { error: codigo, mensaje: "m" };
    const { c } = cliente([json(error, estado)]);
    await expect(llamar(c)).resolves.toEqual({ ok: false, error });
  });

  it("PT-46: el pedido de otra cuenta es un 404, no un resultado de negocio", async () => {
    const { c } = cliente([json({ error: "no_encontrado", mensaje: "m" }, 404)]);
    await expect(c.pedirCodigoDeCanje(PEDIDO, CUENTA, 250)).rejects.toMatchObject({ estado: 404 });
  });

  // Repetir mandaría otro correo o gastaría otro intento del código.
  it.each([
    ["un corte de red", () => new Error("red")],
    ["un 500", () => json({ error: "error_interno", mensaje: "m" }, 500)],
    ["un 429", () => json({ error: "limite_excedido", mensaje: "m" }, 429, { "retry-after": "9" })],
  ])("ni pedir ni confirmar el código se reintentan tras %s", async (_caso, respuesta) => {
    for (const llamar of [
      (c: Cliente) => c.pedirCodigoDeCanje(PEDIDO, CUENTA, 250),
      (c: Cliente) => c.confirmarCodigoDeCanje(PEDIDO, CUENTA, "012345"),
    ]) {
      const { c, llamadas, esperas } = cliente([respuesta(), respuesta()]);
      await expect(llamar(c)).rejects.toBeInstanceOf(ErrorErp);
      expect(llamadas).toHaveLength(1);
      expect(esperas).toEqual([]);
    }
  });

  it("quitar el canje sí se reintenta: repetirlo responde igual", async () => {
    const { c, llamadas } = cliente([new Error("red"), json({ quitado: true })]);
    await expect(c.quitarCanje(PEDIDO, CUENTA)).resolves.toMatchObject({ ok: true });
    expect(llamadas).toHaveLength(2);
  });

  it("no llama al ERP con datos mal formados", async () => {
    const { c, llamadas } = cliente([]);
    await expect(c.puntosDeCliente("../x")).rejects.toThrow();
    await expect(c.pedirCodigoDeCanje("PW-1", CUENTA, 100)).rejects.toThrow();
    await expect(c.pedirCodigoDeCanje(PEDIDO, CUENTA, 1.5)).rejects.toThrow();
    await expect(c.confirmarCodigoDeCanje(PEDIDO, CUENTA, "12")).rejects.toThrow();
    await expect(c.quitarCanje(PEDIDO, "../x")).rejects.toThrow();
    expect(llamadas).toHaveLength(0);
  });
});
