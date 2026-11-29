// Logo oficial de Aspire. Solo en los colores que permite el manual: azul sobre fondos claros,
// blanco sobre azules u oscuros. No se deforma: el ancho fija el tamaño y la proporción se mantiene.

const COLORES = {
  azul: "bg-aspire-azul",
  blanco: "bg-white",
} as const;

export function Logo({
  color = "azul",
  ancho = 150,
}: {
  color?: keyof typeof COLORES;
  ancho?: number;
}) {
  return (
    <span
      role="img"
      aria-label="Aspire"
      className={`logo-marca block ${COLORES[color]}`}
      // Proporción del PNG oficial: 1200 × 324.
      style={{ width: ancho, height: Math.round((ancho * 324) / 1200) }}
    />
  );
}
