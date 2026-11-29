import { describe, expect, it } from "vitest";
import { anioEnLima, formatearNumeroReclamo } from "./numero";

describe("formatearNumeroReclamo", () => {
  it("usa el año y el correlativo con 6 dígitos", () => {
    expect(formatearNumeroReclamo(2026, 7)).toBe("R-2026-000007");
    expect(formatearNumeroReclamo(2027, 123456)).toBe("R-2027-123456");
  });

  it("no corta un correlativo de más de 6 dígitos", () => {
    expect(formatearNumeroReclamo(2026, 1234567)).toBe("R-2026-1234567");
  });
});

describe("anioEnLima", () => {
  it("cuenta el año en la hora de Lima, no en UTC", () => {
    // 2027-01-01 02:30 UTC = 2026-12-31 21:30 en Lima.
    expect(anioEnLima(new Date("2027-01-01T02:30:00Z"))).toBe(2026);
    expect(anioEnLima(new Date("2027-01-01T05:00:00Z"))).toBe(2027);
  });
});
