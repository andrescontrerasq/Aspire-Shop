"use client";

import { useEffect, useRef, useState } from "react";
import type { EstadoCuenta } from "@/cuentas/estado";
import { departamentos, distritosDe, provinciasDe, type Opcion } from "@/ubigeo/ubigeo";
import { CAMPO, Campo, propsDeCampo } from "./piezas";

// Departamento, provincia y distrito en listas encadenadas. Solo se envía el ubigeo del distrito.

export function SelectorUbigeo({ estado, inicial }: { estado: EstadoCuenta; inicial: string }) {
  const [ubigeo, setUbigeo] = useState(inicial);
  const departamento = ubigeo.slice(0, 2);
  const provincia = ubigeo.length >= 4 ? ubigeo.slice(0, 4) : "";
  const distrito = ubigeo.length === 6 ? ubigeo : "";

  // React reinicia el formulario al terminar la acción y las listas quedarían vacías aunque el
  // estado no cambió: se vuelve a poner lo elegido.
  const listas = useRef<(HTMLSelectElement | null)[]>([]);
  useEffect(() => {
    [departamento, provincia, distrito].forEach((valor, i) => {
      const lista = listas.current[i];
      if (lista) lista.value = valor;
    });
    // Solo al volver la acción; los cambios de la persona ya los pinta React.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado]);

  const opciones = (lista: Opcion[]) => (
    <>
      <option value="">Elige…</option>
      {lista.map((o) => (
        <option key={o.codigo} value={o.codigo}>
          {o.nombre}
        </option>
      ))}
    </>
  );

  return (
    <>
      <Campo id="departamento" etiqueta="Departamento">
        <select
          id="departamento"
          ref={(el) => {
            listas.current[0] = el;
          }}
          value={departamento}
          onChange={(e) => setUbigeo(e.target.value)}
          className={CAMPO}
        >
          {opciones(departamentos())}
        </select>
      </Campo>
      <Campo id="provincia" etiqueta="Provincia">
        <select
          id="provincia"
          ref={(el) => {
            listas.current[1] = el;
          }}
          value={provincia}
          onChange={(e) => setUbigeo(e.target.value || departamento)}
          disabled={departamento === ""}
          className={CAMPO}
        >
          {opciones(provinciasDe(departamento))}
        </select>
      </Campo>
      <Campo id="ubigeo" etiqueta="Distrito" error={estado.errores.ubigeo}>
        <select
          {...propsDeCampo(estado, "ubigeo")}
          ref={(el) => {
            listas.current[2] = el;
          }}
          value={distrito}
          onChange={(e) => setUbigeo(e.target.value || provincia)}
          disabled={provincia === ""}
          required
          className={CAMPO}
        >
          {opciones(distritosDe(provincia))}
        </select>
      </Campo>
    </>
  );
}
