import { describe, expect, it, vi } from "vitest";
import { crearEnviadorResend, crearSimulador } from "./enviador";

const mensaje = { para: "ana@example.com", asunto: "Hola", texto: "Cuerpo" };

describe("crearSimulador", () => {
  it("guarda los mensajes en memoria", async () => {
    const s = crearSimulador();
    await s.enviar(mensaje);
    expect(s.enviados).toEqual([mensaje]);
  });
});

describe("crearEnviadorResend", () => {
  it("envía con la clave en la cabecera y el remitente configurado", async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response("{}", { status: 200 })));
    const enviador = crearEnviadorResend({
      apiKey: "re_clave",
      remitente: "Aspire <a@b.pe>",
      fetchImpl: fetchImpl,
    });
    await enviador.enviar(mensaje);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer re_clave");
    expect(JSON.parse(init.body as string)).toEqual({
      from: "Aspire <a@b.pe>",
      to: ["ana@example.com"],
      subject: "Hola",
      text: "Cuerpo",
    });
  });

  it("si el proveedor falla, informa solo el estado y no el correo ni la respuesta", async () => {
    const fetchImpl = () =>
      Promise.resolve(new Response("destinatario ana@example.com inválido", { status: 422 }));
    const enviador = crearEnviadorResend({
      apiKey: "re_clave",
      remitente: "a@b.pe",
      fetchImpl: fetchImpl,
    });
    const error = await enviador.enviar(mensaje).catch((e: Error) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("El proveedor de correo respondió 422");
    expect((error as Error).message).not.toContain("ana@");
  });
});
