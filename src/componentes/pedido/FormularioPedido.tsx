"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useTransition } from "react";
import { CAMPO, Campo, BOTON, ENLACE, propsDeCampo } from "@/componentes/cuenta/piezas";
import { hacerPedido } from "@/pedidos/acciones";
import { ESTADO_PEDIDO_INICIAL } from "@/pedidos/estado";
import { EntregaDelPedido, type EntregaElegida } from "./EntregaDelPedido";

type Cotizacion =
  | { estado: "no_disponible" | "elige_tienda"; mensaje: string }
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
  entrega,
  lineas,
  cotizacion,
  nombreInicial,
  documento,
}: {
  entrega: EntregaElegida;
  lineas: Array<{ nombre: string; cantidad: number }>;
  /** Nula si es un envío y aún no hay dirección. */
  cotizacion: Cotizacion | null;
  nombreInicial: string;
  documento: { tipo: string; numero: string } | null;
}) {
  const [estado, accion, enviando] = useActionState(hacerPedido, ESTADO_PEDIDO_INICIAL);
  const router = useRouter();
  const [cotizando, volverACotizar] = useTransition();
  const valor = (campo: string, defecto: string) => estado.valores[campo] ?? defecto;
  const tipoDocumento = valor("tipoDocumento", documento?.tipo ?? "dni");
  const comprobante = valor("comprobante", "boleta");
  const recojo = entrega.tipo === "recojo";
  // El rechazo de una tienda o dirección ya no aplica al elegir otra.
  const mismoDestino =
    entrega.tipo === valor("entrega", entrega.tipo) &&
    (entrega.elegida === null ||
      entrega.elegida === valor(recojo ? "tienda" : "direccion", entrega.elegida));
  const avisos = mismoDestino
    ? [...(estado.general ? [estado.general] : []), ...Object.values(estado.errores)]
    : [];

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

      <EntregaDelPedido entrega={entrega} />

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
        {!cotizacion ? null : cotizacion.estado === "listo" ? (
          <>
            <Fila nombre="Productos" valor={cotizacion.productos} />
            {cotizacion.descuento ? (
              <Fila nombre="Descuento" valor={`−${cotizacion.descuento}`} />
            ) : null}
            <Fila nombre={recojo ? "Recojo en tienda" : "Envío"} valor={cotizacion.envioTexto} />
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
            {cotizacion.estado === "no_disponible" ? (
              <button
                type="button"
                disabled={cotizando}
                onClick={() => volverACotizar(() => router.refresh())}
                className={`${ENLACE} mt-2 mr-4 text-sm`}
              >
                {cotizando ? "Consultando…" : "Volver a intentar"}
              </button>
            ) : null}
          </>
        )}
        <Link href="/carrito" prefetch={false} className={`${ENLACE} mt-2 inline-block text-sm`}>
          Volver al carrito
        </Link>
      </section>

      {cotizacion?.estado === "listo" ? (
        <form action={accion} className="flex flex-col gap-4" noValidate>
          <input type="hidden" name="entrega" value={entrega.tipo} />
          <input
            type="hidden"
            name={recojo ? "tienda" : "direccion"}
            value={entrega.elegida ?? ""}
          />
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
          {recojo ? (
            <p className="text-sm">
              <input type="hidden" name="comprobante" value="boleta" />
              El recojo en tienda sale con boleta. Si necesitas factura, elige envío a domicilio.
            </p>
          ) : (
            <>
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
            </>
          )}
          {entrega.tipo === "recojo" ? (
            <Campo
              id="telefono"
              etiqueta="Celular"
              ayuda="Solo para este pedido, por si la tienda necesita avisarte algo."
              error={estado.errores.telefono}
            >
              <input
                {...propsDeCampo(estado, "telefono", true)}
                type="tel"
                defaultValue={valor("telefono", entrega.telefono)}
                autoComplete="tel"
                maxLength={20}
                required
                className={CAMPO}
              />
            </Campo>
          ) : null}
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
