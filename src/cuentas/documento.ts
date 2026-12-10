import { esRucValido } from "@/legal/ruc";

// Documento del cliente (cliente único por documento en el ERP). Solo DNI o RUC. El DNI no tiene
// dígito verificador público dentro de sus 8 cifras: solo se valida el formato.

export const TIPOS_DOCUMENTO_CLIENTE = ["dni", "ruc"] as const;
export type TipoDocumentoCliente = (typeof TIPOS_DOCUMENTO_CLIENTE)[number];

export function normalizarDocumento(entrada: string): string {
  return entrada.replace(/[\s-]/g, "");
}

export function esDocumentoValido(tipo: TipoDocumentoCliente, numero: string): boolean {
  return tipo === "dni" ? /^\d{8}$/.test(numero) : esRucValido(numero);
}
