import Link from "next/link";

const ENLACE =
  "inline-flex h-11 items-center rounded-full border border-noche-4 px-5 text-sm font-bold text-aspire-noche hover:bg-aspire-lavanda focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** Enlaces a la página anterior y a la siguiente. Funciona sin JavaScript. */
export function Paginacion({
  pagina,
  paginas,
  href,
}: {
  pagina: number;
  paginas: number;
  href: (pagina: number) => string;
}) {
  if (paginas === 1) return null;
  return (
    <nav aria-label="Páginas" className="mt-10 flex flex-wrap items-center justify-center gap-4">
      {pagina > 1 ? (
        <Link prefetch={false} rel="prev" href={href(pagina - 1)} className={ENLACE}>
          Anterior
        </Link>
      ) : null}
      <p className="text-sm text-noche-4">
        Página {pagina} de {paginas}
      </p>
      {pagina < paginas ? (
        <Link prefetch={false} rel="next" href={href(pagina + 1)} className={ENLACE}>
          Siguiente
        </Link>
      ) : null}
    </nav>
  );
}
