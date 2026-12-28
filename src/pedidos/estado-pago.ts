import type { RespuestasSimuladas } from "./simulador";

// Lo que las acciones del pago devuelven a la pantalla. Aparte: un archivo "use server" solo puede
// exportar funciones.

export type EstadoFormulario =
  | { estado: "simulador"; monto: string; respuestas: RespuestasSimuladas }
  | {
      estado:
        | "vencido"
        | "cancelado"
        | "no_encontrado"
        | "sin_respuesta"
        | "limite"
        | "no_disponible"
        | "canje_en_curso";
    };

export type EstadoRespuesta = "rechazado" | "invalido" | "no_encontrado" | "sin_respuesta";
