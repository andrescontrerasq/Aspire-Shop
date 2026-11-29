// Marcador visible donde irá una foto profesional (aún no la tenemos). No se improvisan imágenes.
export function MarcadorFoto({
  texto,
  detalle,
  className = "",
}: {
  texto: string;
  detalle?: string;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`flex items-center justify-center p-6 text-center text-sm leading-relaxed ${className}`}
    >
      <span>
        [{texto}]
        {detalle ? (
          <>
            <br />
            {detalle}
          </>
        ) : null}
      </span>
    </div>
  );
}
