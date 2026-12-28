import { APIError } from "better-auth/api";
import { expect, it } from "vitest";
import {
  MENSAJE_CREDENCIALES,
  MENSAJE_DEMASIADOS_INTENTOS,
  estadoDeError,
  mensajeDeIngreso,
} from "./mensajes";

it("toma el estado de un error de Better Auth y no el de otro error", () => {
  expect(estadoDeError(new APIError("TOO_MANY_REQUESTS"))).toBe(429);
  expect(estadoDeError(new Error("defecto"))).toBeNull();
});

it("el ingreso no revela si el correo existe", () => {
  for (const estado of [400, 401, 404, 500, null]) {
    expect(mensajeDeIngreso(estado)).toBe(MENSAJE_CREDENCIALES);
  }
});

it("avisa del límite y del correo sin confirmar", () => {
  expect(mensajeDeIngreso(429)).toBe(MENSAJE_DEMASIADOS_INTENTOS);
  expect(mensajeDeIngreso(403)).toContain("Confirma tu correo");
});
