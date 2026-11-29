"use client";

import Link from "next/link";
import { useActionState } from "react";
import { enviarReclamo } from "@/reclamos/accion";
import { ESTADO_INICIAL } from "@/reclamos/estado";

const ANILLO = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const CAMPO = `block w-full rounded-lg border border-noche-4 bg-white px-3 py-2.5 text-base text-aspire-noche ${ANILLO}`;

function Campo({
  id,
  etiqueta,
  error,
  ayuda,
  children,
}: {
  id: string;
  etiqueta: string;
  error?: string;
  ayuda?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-bold text-aspire-noche">
        {etiqueta}
      </label>
      {children}
      {ayuda ? (
        <p id={`${id}-ayuda`} className="text-[13px] text-noche-4">
          {ayuda}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-[13px] font-bold text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function FormularioReclamo() {
  const [estado, accion, enviando] = useActionState(enviarReclamo, ESTADO_INICIAL);
  const { errores, valores } = estado;
  const v = (campo: string, defecto = "") => valores[campo] ?? defecto;
  const props = (id: string, ayuda = false) => ({
    id,
    name: id,
    "aria-invalid": errores[id] ? true : undefined,
    "aria-describedby":
      [errores[id] ? `${id}-error` : null, ayuda ? `${id}-ayuda` : null]
        .filter(Boolean)
        .join(" ") || undefined,
  });
  const mensajes = [...(estado.general ? [estado.general] : []), ...Object.values(errores)];

  return (
    <form action={accion} className="flex flex-col gap-8" noValidate>
      {mensajes.length > 0 ? (
        <div role="alert" className="rounded-xl border-2 border-red-700 bg-white p-4 text-sm">
          <p className="font-bold text-red-700">Revisa lo siguiente antes de enviar:</p>
          <ul className="mt-2 list-disc pl-5 text-aspire-noche">
            {mensajes.map((mensaje) => (
              <li key={mensaje}>{mensaje}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 font-display text-xl font-bold text-aspire-azul">
          1. Tus datos
        </legend>
        <Campo id="tipoDocumento" etiqueta="Tipo de documento" error={errores.tipoDocumento}>
          <select
            {...props("tipoDocumento")}
            defaultValue={v("tipoDocumento", "dni")}
            className={CAMPO}
          >
            <option value="dni">DNI</option>
            <option value="ce">Carné de extranjería</option>
            <option value="pasaporte">Pasaporte</option>
            <option value="ruc">RUC</option>
          </select>
        </Campo>
        <Campo id="numeroDocumento" etiqueta="Número de documento" error={errores.numeroDocumento}>
          <input
            {...props("numeroDocumento")}
            defaultValue={v("numeroDocumento")}
            inputMode="text"
            autoComplete="off"
            required
            className={CAMPO}
          />
        </Campo>
        <Campo id="nombre" etiqueta="Nombre completo" error={errores.nombre}>
          <input
            {...props("nombre")}
            defaultValue={v("nombre")}
            autoComplete="name"
            required
            maxLength={120}
            className={CAMPO}
          />
        </Campo>
        <Campo id="domicilio" etiqueta="Domicilio" error={errores.domicilio}>
          <input
            {...props("domicilio")}
            defaultValue={v("domicilio")}
            autoComplete="street-address"
            required
            maxLength={200}
            className={CAMPO}
          />
        </Campo>
        <Campo id="correo" etiqueta="Correo electrónico" error={errores.correo}>
          <input
            {...props("correo")}
            type="email"
            defaultValue={v("correo")}
            autoComplete="email"
            required
            maxLength={120}
            className={CAMPO}
          />
        </Campo>
        <Campo id="telefono" etiqueta="Teléfono (opcional)" error={errores.telefono}>
          <input
            {...props("telefono")}
            type="tel"
            defaultValue={v("telefono")}
            autoComplete="tel"
            className={CAMPO}
          />
        </Campo>
        <label className="flex items-start gap-3 text-sm text-aspire-noche">
          <input
            type="checkbox"
            name="esMenor"
            defaultChecked={v("esMenor") === "on"}
            className="mt-1 size-5"
          />
          <span>Soy menor de edad</span>
        </label>
        <Campo
          id="nombreApoderado"
          etiqueta="Nombre del padre, madre o apoderado (solo si eres menor de edad)"
          error={errores.nombreApoderado}
        >
          <input
            {...props("nombreApoderado")}
            defaultValue={v("nombreApoderado")}
            maxLength={120}
            className={CAMPO}
          />
        </Campo>
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 font-display text-xl font-bold text-aspire-azul">
          2. Lo que compraste
        </legend>
        <Campo id="tipoBien" etiqueta="Tipo de bien contratado" error={errores.tipoBien}>
          <select {...props("tipoBien")} defaultValue={v("tipoBien", "producto")} className={CAMPO}>
            <option value="producto">Producto</option>
            <option value="servicio">Servicio</option>
          </select>
        </Campo>
        <Campo
          id="descripcionBien"
          etiqueta="Descripción del producto o servicio"
          error={errores.descripcionBien}
        >
          <input
            {...props("descripcionBien")}
            defaultValue={v("descripcionBien")}
            required
            maxLength={200}
            className={CAMPO}
          />
        </Campo>
        <Campo
          id="numeroPedido"
          etiqueta="Número de pedido o comprobante (opcional)"
          error={errores.numeroPedido}
        >
          <input
            {...props("numeroPedido")}
            defaultValue={v("numeroPedido")}
            maxLength={40}
            className={CAMPO}
          />
        </Campo>
        <Campo
          id="montoReclamado"
          etiqueta="Monto reclamado en soles (opcional)"
          error={errores.montoReclamado}
          ayuda="Por ejemplo: 120.50"
        >
          <input
            {...props("montoReclamado", true)}
            defaultValue={v("montoReclamado")}
            inputMode="decimal"
            className={CAMPO}
          />
        </Campo>
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 font-display text-xl font-bold text-aspire-azul">
          3. Tu reclamo o queja
        </legend>
        <Campo
          id="tipo"
          etiqueta="Tipo"
          error={errores.tipo}
          ayuda="Reclamo: no estás conforme con el producto o servicio. Queja: no estás conforme con la atención."
        >
          <select {...props("tipo", true)} defaultValue={v("tipo", "reclamo")} className={CAMPO}>
            <option value="reclamo">Reclamo</option>
            <option value="queja">Queja</option>
          </select>
        </Campo>
        <Campo id="detalle" etiqueta="Detalle" error={errores.detalle}>
          <textarea
            {...props("detalle")}
            defaultValue={v("detalle")}
            rows={5}
            required
            maxLength={2000}
            className={CAMPO}
          />
        </Campo>
        <Campo
          id="pedidoConsumidor"
          etiqueta="Pedido del consumidor"
          error={errores.pedidoConsumidor}
        >
          <textarea
            {...props("pedidoConsumidor")}
            defaultValue={v("pedidoConsumidor")}
            rows={3}
            required
            maxLength={1000}
            className={CAMPO}
          />
        </Campo>
      </fieldset>

      <div className="flex flex-col gap-2">
        <label className="flex items-start gap-3 text-sm text-aspire-noche">
          <input
            type="checkbox"
            name="consentimiento"
            id="consentimiento"
            aria-invalid={errores.consentimiento ? true : undefined}
            className="mt-1 size-5"
          />
          <span>
            Acepto el tratamiento de mis datos personales para atender este reclamo, según la{" "}
            <Link href="/privacidad" prefetch={false} className="font-bold underline">
              política de privacidad
            </Link>
            .
          </span>
        </label>
        {errores.consentimiento ? (
          <p className="text-[13px] font-bold text-red-700">{errores.consentimiento}</p>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={enviando}
        className={`inline-flex h-12 items-center justify-center self-start rounded-full bg-aspire-azul px-8 text-base font-bold text-white hover:bg-aspire-indigo disabled:opacity-60 ${ANILLO}`}
      >
        {enviando ? "Enviando…" : "Enviar"}
      </button>
    </form>
  );
}
