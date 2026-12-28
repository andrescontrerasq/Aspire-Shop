"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useTransition } from "react";
import { CAMPO, Campo, BOTON, ENLACE, propsDeCampo } from "@/componentes/cuenta/piezas";
import { hacerPedido } from "@/pedidos/acciones";
import { ESTADO_PEDIDO_INICIAL } from "@/pedidos/estado";

type Cotizacion =
  | { estado: "no_disponible"; mensaje: string }
  | {
      estado: "listo";
      lineas: string;
      cupon: string;
      productos: string;
      descuento: string | null;
      envio: string;
      envioTexto: string;
      total: string;
      totalTexto: string;
      plazo: string | null;
    };

function Fila({ nombre, valor }: { nombre: string; valor: string }) {
  return (
    <p className="flex justify-between gap-4">
      <span>{nombre}</span>
      <span>{valor}</span>
    </p>
  );
}

export function FormularioPedido({
  direcciones,
  elegida,
  lineas,
  cotizacion,
  nombreInicial,
  documento,
}: {
  direcciones: Array<{ id: string; texto: string }>;
  elegida: string;
  lineas: Array<{ nombre: string; cantidad: number }>;
  cotizacion: Cotizacion;
  nombreInicial: string;
  documento: { tipo: string; numero: string } | null;
}) {
  const [estado, accion, enviando] = useActionState(hacerPedido, ESTADO_PEDIDO_INICIAL);
  const router = useRouter();
  const [cotizando, volverACotizar] = useTransition();
  const valor = (campo: string, defecto: string) => estado.valores[campo] ?? defecto;
  const tipoDocumento = valor("tipoDocumento", documento?.tipo ?? "dni");
  const comprobante = valor("comprobante", "boleta");
  const avisos = [...(estado.general ? [estado.general] : []), ...Object.values(estado.errores)];

  return (
    <div className="flex flex-col gap-6 text-aspire-noche">
      {avisos.length > 0 ? (
        <div role="alert" className="rounded-xl border-2 border-red-700 bg-white p-4 text-sm">
          <ul className="list-disc pl-5">
            {avisos.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <section aria-labelledby="titulo-envio">
        <h2 id="titulo-envio" className="mb-2 text-lg font-bold text-aspire-azul">
          Envío a
        </h2>
        <ul className="flex flex-col gap-2">
          {direcciones.map((d) => (
            <li key={d.id}>
              {d.id === elegida ? (
                <p className="rounded-xl border-2 border-aspire-azul bg-white p-3 text-sm font-bold">
                  {d.texto}
                </p>
              ) : (
                <Link
                  href={`/checkout?direccion=${d.id}`}
                  prefetch={false}
                  className="block rounded-xl border border-noche-4 bg-white p-3 text-sm underline-offset-4 hover:underline"
                >
                  {d.texto}
                </Link>
              )}
            </li>
          ))}
        </ul>
        <Link
          href="/cuenta/direcciones"
          prefetch={false}
          className={`${ENLACE} mt-2 inline-block text-sm`}
        >
          Administrar direcciones
        </Link>
      </section>

      <section aria-labelledby="titulo-resumen" className="rounded-xl bg-aspire-lavanda p-4">
        <h2 id="titulo-resumen" className="mb-2 text-lg font-bold text-aspire-azul">
          Resumen
        </h2>
        <ul className="mb-3 text-sm">
          {lineas.map((l) => (
            <li key={l.nombre}>
              {l.cantidad} × {l.nombre}
            </li>
          ))}
        </ul>
        {cotizacion.estado === "listo" ? (
          <>
            <Fila nombre="Productos" valor={cotizacion.productos} />
            {cotizacion.descuento ? (
              <Fila nombre="Descuento" valor={`−${cotizacion.descuento}`} />
            ) : null}
            <Fila nombre="Envío" valor={cotizacion.envioTexto} />
            {cotizacion.plazo ? <p className="text-sm">Llega en {cotizacion.plazo}.</p> : null}
            <p className="mt-2 flex justify-between gap-4 text-lg font-bold">
              <span>Total</span>
              <span>{cotizacion.totalTexto}</span>
            </p>
          </>
        ) : (
          <>
            <p role="status" className="text-sm font-bold">
              {cotizacion.mensaje}
            </p>
            <button
              type="button"
              disabled={cotizando}
              onClick={() => volverACotizar(() => router.refresh())}
              className={`${ENLACE} mt-2 mr-4 text-sm`}
            >
              {cotizando ? "Consultando…" : "Volver a intentar"}
            </button>
          </>
        )}
        <Link href="/carrito" prefetch={false} className={`${ENLACE} mt-2 inline-block text-sm`}>
          Volver al carrito
        </Link>
      </section>

      {cotizacion.estado === "listo" ? (
        <form action={accion} className="flex flex-col gap-4" noValidate>
          <input type="hidden" name="direccion" value={elegida} />
          <input type="hidden" name="lineas" value={cotizacion.lineas} />
          <input type="hidden" name="cupon" value={cotizacion.cupon} />
          <input type="hidden" name="envio" value={cotizacion.envio} />
          <input type="hidden" name="total" value={cotizacion.total} />

          <Campo id="nombre" etiqueta="Nombre del titular" error={estado.errores.nombre}>
            <input
              {...propsDeCampo(estado, "nombre")}
              defaultValue={valor("nombre", nombreInicial)}
              autoComplete="name"
              maxLength={120}
              required
              className={CAMPO}
            />
          </Campo>
          <Campo id="tipoDocumento" etiqueta="Tipo de documento">
            {/* La clave conserva lo elegido cuando React reinicia el formulario. */}
            <select
              key={tipoDocumento}
              id="tipoDocumento"
              name="tipoDocumento"
              defaultValue={tipoDocumento}
              className={CAMPO}
            >
              <option value="dni">DNI</option>
              <option value="ce">Carné de extranjería</option>
              <option value="ruc">RUC</option>
            </select>
          </Campo>
          <Campo
            id="numeroDocumento"
            etiqueta="Número de documento"
            error={estado.errores.numeroDocumento}
          >
            <input
              {...propsDeCampo(estado, "numeroDocumento")}
              defaultValue={valor("numeroDocumento", documento?.numero ?? "")}
              maxLength={15}
              required
              className={CAMPO}
            />
          </Campo>
          <Campo id="comprobante" etiqueta="Comprobante" error={estado.errores.comprobante}>
            <select
              key={comprobante}
              {...propsDeCampo(estado, "comprobante")}
              defaultValue={comprobante}
              className={CAMPO}
            >
              <option value="boleta">Boleta</option>
              <option value="factura">Factura</option>
            </select>
          </Campo>
          <Campo
            id="razonSocial"
            etiqueta="Razón social (solo factura)"
            error={estado.errores.razonSocial}
          >
            <input
              {...propsDeCampo(estado, "razonSocial")}
              defaultValue={valor("razonSocial", "")}
              autoComplete="organization"
              maxLength={200}
              className={CAMPO}
            />
          </Campo>
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              name="consentimiento"
              defaultChecked={valor("consentimiento", "") === "on"}
              className="mt-1 size-5"
            />
            <span>
              Acepto que mis datos se usen para preparar y entregar este pedido, según la{" "}
              <Link href="/privacidad" prefetch={false} className={ENLACE}>
                política de privacidad
              </Link>
              .
            </span>
          </label>
          <button type="submit" disabled={enviando} className={BOTON}>
            {enviando ? "Reservando…" : "Reservar mi pedido"}
          </button>
        </form>
      ) : null}
    </div>
  );
}
