import type { DatosEmpresa } from "@/legal/empresa";

// Mientras falten los datos de la empresa, la página lo dice con claridad: no se inventan y la tienda
// no debe publicarse así (puerta «E3 → publicar»).
export function AvisoEmpresa({ empresa }: { empresa: DatosEmpresa }) {
  if (empresa.completos) return null;
  return (
    <p role="note" className="mb-6 rounded-xl bg-aspire-lavanda p-4 text-sm text-aspire-noche">
      Faltan los datos de la empresa (razón social, RUC, domicilio y correo de contacto). Se
      configuran con las variables <code>EMPRESA_*</code> antes de publicar la tienda.
    </p>
  );
}
