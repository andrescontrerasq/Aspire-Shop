"use client";

import { useActionState } from "react";
import { IconoFavoritos } from "@/componentes/iconos";
import { cambiarFavorito } from "@/favoritos/acciones";

export function BotonFavorito({
  codigo,
  nombre,
  guardado,
}: {
  codigo: string;
  nombre: string;
  guardado: boolean;
}) {
  const [estado, accion, enviando] = useActionState(cambiarFavorito, { aviso: null });
  const marcado = enviando ? !guardado : guardado;
  return (
    <form action={accion} className="relative">
      <input type="hidden" name="codigo" value={codigo} />
      <input type="hidden" name="accion" value={guardado ? "quitar" : "guardar"} />
      <button
        type="submit"
        aria-pressed={marcado}
        aria-label={`Guardar ${nombre} en favoritos`}
        className={`inline-flex size-11 items-center justify-center rounded-full bg-white text-aspire-azul hover:bg-aspire-lavanda focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
          marcado ? "[&_path]:fill-current" : ""
        }`}
      >
        <IconoFavoritos />
      </button>
      {estado.aviso ? (
        <p
          role="alert"
          className="absolute top-full right-0 mt-1 w-40 rounded-lg bg-aspire-noche p-2 text-xs text-white"
        >
          {estado.aviso}
        </p>
      ) : null}
    </form>
  );
}
