import { describe, expect, it } from "vitest";
import { rutaDeAuthPermitida } from "./ruta-publica";

describe("rutaDeAuthPermitida", () => {
  it("permite solo los dos enlaces que llegan por correo", () => {
    expect(rutaDeAuthPermitida("GET", "/verify-email")).toBe(true);
    expect(rutaDeAuthPermitida("GET", "/reset-password/abc_DEF-123")).toBe(true);
  });

  it("rechaza todo lo demás, también por POST", () => {
    for (const ruta of [
      "/sign-in/email",
      "/sign-up/email",
      "/sign-out",
      "/get-session",
      "/list-sessions",
      "/delete-user",
      "/update-user",
      "/reset-password",
      "/reset-password/",
      "/reset-password/a/b",
      "/verify-email/extra",
    ]) {
      expect(rutaDeAuthPermitida("GET", ruta)).toBe(false);
    }
    expect(rutaDeAuthPermitida("POST", "/verify-email")).toBe(false);
    expect(rutaDeAuthPermitida("POST", "/sign-in/email")).toBe(false);
  });
});
