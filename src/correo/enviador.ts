// Correo transaccional detrás de una interfaz (ADR 0007): la W4 no espera al dominio. El simulador
// guarda los mensajes en memoria (pruebas) y, en desarrollo, los muestra en la consola local.
// Resend se conecta con su clave y el remitente del dominio verificado.

export type MensajeCorreo = { para: string; asunto: string; texto: string };

export interface EnviadorDeCorreo {
  enviar(mensaje: MensajeCorreo): Promise<void>;
}

export type EnviadorSimulado = EnviadorDeCorreo & { readonly enviados: MensajeCorreo[] };

export function crearSimulador(opciones: { aConsola?: boolean } = {}): EnviadorSimulado {
  const enviados: MensajeCorreo[] = [];
  return {
    enviados,
    enviar(mensaje) {
      enviados.push(mensaje);
      // Solo en desarrollo: el enlace de verificación es lo que hace falta para probar a mano.
      if (opciones.aConsola) console.info(`[correo simulado] ${mensaje.asunto}\n${mensaje.texto}`);
      return Promise.resolve();
    },
  };
}

type Fetch = typeof fetch;

export function crearEnviadorResend(config: {
  apiKey: string;
  remitente: string;
  fetchImpl?: Fetch;
}): EnviadorDeCorreo {
  const llamar = config.fetchImpl ?? fetch;
  return {
    async enviar(mensaje) {
      const respuesta = await llamar("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: config.remitente,
          to: [mensaje.para],
          subject: mensaje.asunto,
          text: mensaje.texto,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      // El cuerpo del error puede traer el correo del destinatario: solo se informa el estado.
      if (!respuesta.ok) throw new Error(`El proveedor de correo respondió ${respuesta.status}`);
    },
  };
}
