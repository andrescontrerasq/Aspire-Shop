import { createHash } from "node:crypto";

// Foto de prueba para las e2e: un JPEG real de 64 × 48 px (Next la procesa con sharp). Se guarda en
// la carpeta de fotos de las e2e y se anuncia como la foto principal de un producto de ejemplo.
export const JPEG_DE_PRUEBA = Buffer.from(
  "/9j/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCAAwAEADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFgEBAQEAAAAAAAAAAAAAAAAAAAUG/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AhgNMjgAAAAAAAAAAAAAAAAAAAAAP/9k=",
  "base64",
);

export const FOTO_E2E = {
  codigoProducto: "EJ-ZAP-001",
  /** Solo este color tiene foto: los demás siguen con el marcador. */
  color: "Azul",
  fotoId: "f2e2e2e2-0000-4000-8000-000000000001",
  hash: createHash("sha256").update(JPEG_DE_PRUEBA).digest("hex"),
  ancho: 64,
  alto: 48,
} as const;

export const CARPETA_FOTOS_E2E = "./.datos/e2e-fotos";
