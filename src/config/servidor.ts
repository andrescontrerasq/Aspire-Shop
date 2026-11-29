import { leerEntorno } from "./entorno";

// Entorno del servidor, validado una vez. Si falta o es inválida una variable, el arranque
// falla con el nombre de la variable (nunca su valor).
export const entorno = leerEntorno(process.env);
