// RUC peruano: 11 dígitos, prefijo que SUNAT asigna (10, 15, 16, 17 o 20) y dígito verificador
// módulo 11 sobre los diez primeros con los pesos 5,4,3,2,7,6,5,4,3,2.

const PESOS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2] as const;
const PREFIJOS = new Set(["10", "15", "16", "17", "20"]);

export function esRucValido(ruc: string): boolean {
  if (!/^\d{11}$/.test(ruc) || !PREFIJOS.has(ruc.slice(0, 2))) return false;
  const suma = PESOS.reduce((acc, peso, i) => acc + peso * Number(ruc[i]), 0);
  const verificador = (11 - (suma % 11)) % 10;
  return verificador === Number(ruc[10]);
}
