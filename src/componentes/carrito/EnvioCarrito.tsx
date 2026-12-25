import { elegirEntrega } from "@/carrito/acciones";
import { GRUPOS_DESTINO, VALOR_RECOJO, type Entrega, type ResumenEnvio } from "@/carrito/envio";

const ANILLO = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function mensaje(entrega: Entrega | null, envio: ResumenEnvio | null, cuponDeEnvio: boolean) {
  if (entrega?.tipo === "recojo" && cuponDeEnvio) {
    return "Este cupón es de envío gratis y tu pedido no tiene envío.";
  }
  if (!envio) return "";
  if (envio.estado !== "cotizado") return envio.mensaje;
  if (envio.motivo === "recojo") return "Recoges en una de nuestras tiendas, sin costo.";
  const lugar = entrega?.tipo === "despacho" ? entrega.lugar : "";
  return `Envío a ${lugar}${envio.plazo ? `: llega en ${envio.plazo}.` : "."}`;
}

export function EnvioCarrito({
  entrega,
  envio,
  cuponDeEnvio,
}: {
  entrega: Entrega | null;
  envio: ResumenEnvio | null;
  cuponDeEnvio: boolean;
}) {
  const valor = entrega?.tipo === "despacho" ? entrega.ubigeo : (entrega?.tipo ?? "");
  return (
    <div className="flex flex-col gap-2">
      <form action={elegirEntrega} className="flex flex-col gap-2">
        <label htmlFor="destino" className="text-sm font-bold">
          ¿Dónde lo recibes?
        </label>
        <div className="flex gap-2">
          <select
            // La clave sincroniza la lista con lo guardado tras cada envío del formulario.
            key={valor}
            id="destino"
            name="destino"
            required
            defaultValue={valor}
            className={`h-11 min-w-0 flex-1 rounded-full border border-noche-4 bg-white px-4 text-base ${ANILLO}`}
          >
            <option value="" disabled>
              Elige una opción
            </option>
            <option value={VALOR_RECOJO}>Recojo en tienda</option>
            {GRUPOS_DESTINO.map((grupo) => (
              <optgroup key={grupo.nombre} label={grupo.nombre}>
                {grupo.opciones.map((opcion) => (
                  <option key={opcion.valor} value={opcion.valor}>
                    {opcion.nombre}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <button
            type="submit"
            className={`h-11 rounded-full bg-aspire-azul px-5 text-sm font-bold text-white ${ANILLO}`}
          >
            Calcular
          </button>
        </div>
      </form>
      <p data-testid="aviso-envio" aria-live="polite" className="text-sm font-bold">
        {mensaje(entrega, envio, cuponDeEnvio)}
      </p>
    </div>
  );
}
