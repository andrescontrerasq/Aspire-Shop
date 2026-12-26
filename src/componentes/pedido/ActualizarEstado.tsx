"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

// Vuelve a pedir la página mientras el ERP confirma el pago. Cada espera es más larga: el ERP
// admite un número limitado de consultas por minuto para toda la tienda.
const ESPERAS_MS = [2_000, 3_000, 5_000, 8_000, 13_000, 20_000];

export function ActualizarEstado() {
  const router = useRouter();
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    const espera = ESPERAS_MS[intento];
    if (espera === undefined) return;
    const reloj = setTimeout(() => {
      router.refresh();
      setIntento(intento + 1);
    }, espera);
    return () => clearTimeout(reloj);
  }, [intento, router]);

  return (
    <p role="status">
      {intento < ESPERAS_MS.length
        ? "Esto suele tardar unos segundos."
        : "Está tardando más de lo normal. Tu pago sigue en revisión: vuelve a abrir esta página en unos minutos."}
    </p>
  );
}
