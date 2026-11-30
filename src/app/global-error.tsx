"use client";

// Último recurso: falla el propio layout. Reemplaza toda la página, así que lleva su <html> y
// estilos en línea (los de la hoja global pueden no haber cargado). Mismos colores de marca.

export default function ErrorGlobal({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="es-PE">
      <body
        style={{
          margin: 0,
          fontFamily: "system-ui, sans-serif",
          color: "#14153f",
          background: "#fff",
        }}
      >
        <main style={{ maxWidth: 640, margin: "0 auto", padding: "4rem 1rem" }}>
          <h1 style={{ color: "#000970", fontSize: "2rem" }}>Aspire está tardando en responder</h1>
          <p style={{ fontSize: "1.125rem" }}>
            Fue un problema nuestro, no tuyo. Inténtalo de nuevo en unos segundos.
          </p>
          {error.digest ? <p>Código de referencia: {error.digest}</p> : null}
          <button
            type="button"
            onClick={reset}
            style={{
              height: 52,
              padding: "0 1.75rem",
              borderRadius: 999,
              border: 0,
              background: "#000970",
              color: "#fff",
              fontWeight: 700,
              fontSize: "1rem",
              cursor: "pointer",
            }}
          >
            Intentar de nuevo
          </button>
        </main>
      </body>
    </html>
  );
}
