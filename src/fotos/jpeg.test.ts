import { describe, expect, it } from "vitest";
import { MAX_BYTES_FOTO, esJpegCompleto } from "./jpeg";

const jpeg = (largo = 10) => {
  const bytes = new Uint8Array(largo);
  bytes[0] = 0xff;
  bytes[1] = 0xd8;
  bytes[2] = 0xff;
  bytes[largo - 2] = 0xff;
  bytes[largo - 1] = 0xd9;
  return bytes;
};

describe("esJpegCompleto", () => {
  it("acepta un archivo que empieza con la firma JPEG y termina con su marca de fin", () => {
    expect(esJpegCompleto(jpeg())).toBe(true);
  });

  it("rechaza un PNG, un PDF y un archivo vacío aunque se llamen .jpg", () => {
    expect(esJpegCompleto(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(
      false,
    );
    expect(esJpegCompleto(new TextEncoder().encode("%PDF-1.7 ..."))).toBe(false);
    expect(esJpegCompleto(new Uint8Array())).toBe(false);
  });

  it("rechaza un JPEG cortado (sin marca de fin)", () => {
    const cortado = jpeg();
    cortado[cortado.length - 1] = 0x00;
    expect(esJpegCompleto(cortado)).toBe(false);
  });

  it("rechaza lo que pasa del tope de tamaño", () => {
    expect(esJpegCompleto(jpeg(MAX_BYTES_FOTO))).toBe(true);
    expect(esJpegCompleto(jpeg(MAX_BYTES_FOTO + 1))).toBe(false);
  });
});
