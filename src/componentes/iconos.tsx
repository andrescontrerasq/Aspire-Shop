// Íconos de trazo propios (sin dependencias). Decorativos: el texto accesible va en el botón o enlace.

const BASE = {
  width: 22,
  height: 22,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
  focusable: false,
} as const;

export function IconoBuscar() {
  return (
    <svg {...BASE} width={18} height={18}>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  );
}

export function IconoCuenta() {
  return (
    <svg {...BASE}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </svg>
  );
}

export function IconoFavoritos() {
  return (
    <svg {...BASE}>
      <path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" />
    </svg>
  );
}

export function IconoCarrito() {
  return (
    <svg {...BASE}>
      <path d="M5 8h14l-1 12H6L5 8z" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </svg>
  );
}

export function IconoMenu() {
  return (
    <svg {...BASE}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}
