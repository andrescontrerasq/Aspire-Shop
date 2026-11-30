import { MarcoPagina } from "@/componentes/MarcoPagina";

// Estado de carga común: mientras llega la página se ve el marco (cabecera y pie) y esqueletos
// con la forma de un listado. Sin animación si la persona pidió menos movimiento.

function Esqueleto({ className }: { className: string }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-xl bg-aspire-lavanda motion-safe:animate-pulse ${className}`}
    />
  );
}

export function CargandoListado() {
  return (
    <MarcoPagina>
      <div aria-busy="true" className="mx-auto max-w-7xl px-4 py-6 sm:px-8 lg:px-14 lg:py-10">
        <p role="status" className="sr-only">
          Cargando…
        </p>
        <Esqueleto className="mb-3 h-5 w-48" />
        <Esqueleto className="mb-8 h-12 w-72 max-w-full" />
        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-6 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <li key={i} className="flex flex-col gap-3">
              <Esqueleto className="aspect-square w-full" />
              <Esqueleto className="h-4 w-3/4" />
              <Esqueleto className="h-4 w-1/3" />
            </li>
          ))}
        </ul>
      </div>
    </MarcoPagina>
  );
}
