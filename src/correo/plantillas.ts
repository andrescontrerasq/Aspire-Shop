import type { MensajeCorreo } from "./enviador";

// Textos de los correos de la cuenta. Texto plano, sin la contraseña nunca. El enlace es de un solo
// uso y vence (ADR 0007).

const PIE = "Si no fuiste tú, ignora este mensaje: no se hará ningún cambio.";

function primerNombre(nombre: string): string {
  return nombre.trim().split(/\s+/)[0] ?? "";
}

export function correoDeVerificacion(datos: {
  para: string;
  nombre: string;
  enlace: string;
}): MensajeCorreo {
  return {
    para: datos.para,
    asunto: "Confirma tu correo en Aspire",
    texto: [
      `Hola ${primerNombre(datos.nombre)},`,
      "",
      "Confirma tu correo para activar tu cuenta (el enlace vence en 1 hora):",
      datos.enlace,
      "",
      PIE,
    ].join("\n"),
  };
}

export function correoDeRecuperacion(datos: {
  para: string;
  nombre: string;
  enlace: string;
}): MensajeCorreo {
  return {
    para: datos.para,
    asunto: "Restablece tu contraseña de Aspire",
    texto: [
      `Hola ${primerNombre(datos.nombre)},`,
      "",
      "Usa este enlace para elegir una contraseña nueva (vence en 1 hora y sirve una sola vez):",
      datos.enlace,
      "",
      PIE,
    ].join("\n"),
  };
}

// Alguien intentó registrarse con un correo que ya tiene cuenta. La pantalla responde igual que
// con un correo nuevo (no revela si existe); este aviso va solo al dueño del correo.
export function correoDeCuentaExistente(datos: {
  para: string;
  nombre: string;
  enlaceIngreso: string;
}): MensajeCorreo {
  return {
    para: datos.para,
    asunto: "Ya tienes una cuenta en Aspire",
    texto: [
      `Hola ${primerNombre(datos.nombre)},`,
      "",
      "Alguien intentó crear una cuenta con tu correo, pero ya tienes una. Puedes ingresar aquí:",
      datos.enlaceIngreso,
      "",
      "Si olvidaste tu contraseña, usa «Olvidé mi contraseña» en esa pantalla.",
      PIE,
    ].join("\n"),
  };
}
