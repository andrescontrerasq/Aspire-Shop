import Decimal from "decimal.js";
import { z } from "zod";

// Dinero en soles (ADR 0005): aritmética decimal, entrada y salida siempre como texto.
// La tienda no calcula precios ni IGV: los muestra y suma líneas; el ERP confirma al comprar.

const FORMATO = /^-?\d+(\.\d{1,2})?$/;

// Una instancia propia para no depender de la configuración global de decimal.js.
const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

export class Dinero {
  readonly #valor: Decimal;

  private constructor(valor: Decimal) {
    this.#valor = valor;
  }

  static desde(texto: string): Dinero {
    if (!FORMATO.test(texto)) {
      throw new Error("Importe inválido: se espera texto con hasta 2 decimales");
    }
    return new Dinero(new D(texto));
  }

  static cero(): Dinero {
    return new Dinero(new D(0));
  }

  static sumarTodos(importes: readonly Dinero[]): Dinero {
    return importes.reduce((total, importe) => total.sumar(importe), Dinero.cero());
  }

  sumar(otro: Dinero): Dinero {
    return new Dinero(this.#valor.plus(otro.#valor));
  }

  restar(otro: Dinero): Dinero {
    return new Dinero(this.#valor.minus(otro.#valor));
  }

  multiplicar(cantidad: number): Dinero {
    if (!Number.isSafeInteger(cantidad) || cantidad < 0) {
      throw new Error("La cantidad debe ser un entero no negativo");
    }
    return new Dinero(this.#valor.times(cantidad));
  }

  esIgual(otro: Dinero): boolean {
    return this.#valor.equals(otro.#valor);
  }

  esMayorQue(otro: Dinero): boolean {
    return this.#valor.greaterThan(otro.#valor);
  }

  esCero(): boolean {
    return this.#valor.isZero();
  }

  aTexto(): string {
    return this.#valor.toFixed(2);
  }

  formatearSoles(): string {
    const [entero = "0", decimales = "00"] = this.#valor.abs().toFixed(2).split(".");
    const conMiles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    const signo = this.#valor.isNegative() && !this.#valor.isZero() ? "-" : "";
    return `${signo}S/ ${conMiles}.${decimales}`;
  }
}

// Para validar importes que llegan de fuera (eventos del ERP, pasarela): texto, nunca number.
export const esquemaImporte = z
  .string()
  .regex(FORMATO, "Importe inválido")
  .transform((texto) => Dinero.desde(texto));
