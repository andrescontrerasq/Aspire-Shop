// Celular peruano: 9 dígitos que empiezan con 9, con o sin +51. Se guarda como +51XXXXXXXXX.

export function normalizarTelefono(entrada: string): string | null {
  const compacto = entrada.trim().replace(/[\s-]/g, "");
  const coincide = /^(?:\+?51)?(9\d{8})$/.exec(compacto);
  return coincide ? `+51${coincide[1]}` : null;
}
