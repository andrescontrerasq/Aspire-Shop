import { describe, expect, it } from "vitest";
import { IP_DESCONOCIDA, ipDelVisitante } from "./ip";

describe("ipDelVisitante", () => {
  it("toma el último valor de x-forwarded-for: el que agregó nuestro propio proxy", () => {
    expect(ipDelVisitante("1.1.1.1, 2.2.2.2, 203.0.113.7")).toBe("203.0.113.7");
  });

  it("un valor falsificado por el cliente al inicio no cambia la clave", () => {
    expect(ipDelVisitante("9.9.9.9, 203.0.113.7")).toBe("203.0.113.7");
    expect(ipDelVisitante("8.8.8.8, 203.0.113.7")).toBe("203.0.113.7");
  });

  it("con varios proxies de confianza toma el N-ésimo desde la derecha", () => {
    expect(ipDelVisitante("198.51.100.4, 10.0.0.2, 10.0.0.1", 3)).toBe("198.51.100.4");
    expect(ipDelVisitante("10.0.0.2, 10.0.0.1", 3)).toBe(IP_DESCONOCIDA);
  });

  it("acepta IPv4 e IPv6", () => {
    expect(ipDelVisitante("203.0.113.7")).toBe("203.0.113.7");
    expect(ipDelVisitante("2001:db8::1")).toBe("2001:db8::1");
    expect(ipDelVisitante(" 2001:DB8::1 ")).toBe("2001:db8::1");
  });

  it.each([
    null,
    "",
    "   ",
    "no-es-ip",
    "999.1.1.1",
    "1.2.3",
    "<script>",
    "a".repeat(100),
    ",",
    "1.1.1.1, ",
  ])("%j cae en el cupo compartido", (entrada) => {
    expect(ipDelVisitante(entrada)).toBe(IP_DESCONOCIDA);
  });
});
