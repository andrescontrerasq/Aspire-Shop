// Datos de la empresa para las páginas legales. Salen del entorno: no se inventan. Si falta alguno,
// la página lo avisa y no se publica hasta completarlos.

type Fuente = Partial<
  Record<
    "EMPRESA_RAZON_SOCIAL" | "EMPRESA_RUC" | "EMPRESA_DOMICILIO" | "EMPRESA_CORREO",
    string | undefined
  >
>;

export type DatosEmpresa =
  | {
      completos: true;
      razonSocial: string;
      ruc: string;
      domicilio: string;
      correo: string;
    }
  | { completos: false; faltantes: ("razonSocial" | "ruc" | "domicilio" | "correo")[] };

export function datosDeLaEmpresa(fuente: Fuente): DatosEmpresa {
  const razonSocial = fuente.EMPRESA_RAZON_SOCIAL?.trim();
  const ruc = fuente.EMPRESA_RUC?.trim();
  const domicilio = fuente.EMPRESA_DOMICILIO?.trim();
  const correo = fuente.EMPRESA_CORREO?.trim();
  if (razonSocial && ruc && domicilio && correo) {
    return { completos: true, razonSocial, ruc, domicilio, correo };
  }
  const faltantes: ("razonSocial" | "ruc" | "domicilio" | "correo")[] = [];
  if (!razonSocial) faltantes.push("razonSocial");
  if (!ruc) faltantes.push("ruc");
  if (!domicilio) faltantes.push("domicilio");
  if (!correo) faltantes.push("correo");
  return { completos: false, faltantes };
}
