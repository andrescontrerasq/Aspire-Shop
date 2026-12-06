import { entorno } from "@/config/servidor";
import { contactoDeLaTienda, enlaceWhatsApp } from "@/contacto/contacto";

// Con el número definido (WHATSAPP_NUMERO) el botón abre WhatsApp; sin él queda como marcador, sin
// enlace.

const BOTON = "inline-flex h-13 items-center rounded-full bg-aspire-azul px-7 font-bold text-white";

export function BannerWhatsApp() {
  const { whatsapp } = contactoDeLaTienda(entorno);
  return (
    <section aria-labelledby="dudas-talla" className="bg-aspire-verde">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-6 px-4 py-12 sm:px-8 lg:gap-8 lg:px-14">
        <div className="flex-[1_1_420px]">
          <h2
            id="dudas-talla"
            className="mb-2 font-display text-3xl font-bold text-aspire-azul italic"
          >
            ¿Dudas con tu talla?
          </h2>
          <p className="text-base leading-relaxed text-aspire-noche">
            Escríbenos por WhatsApp y te ayudamos a elegir. Respuesta rápida y sin vueltas.
          </p>
        </div>
        {whatsapp ? (
          <a
            href={enlaceWhatsApp(whatsapp, "Hola, tengo una duda con mi talla.")}
            target="_blank"
            rel="noopener noreferrer"
            className={`${BOTON} hover:bg-azul-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`}
          >
            Escribir por WhatsApp
            <span className="sr-only"> (se abre en una pestaña nueva)</span>
          </a>
        ) : (
          <span className={BOTON}>WhatsApp [número por definir]</span>
        )}
      </div>
    </section>
  );
}
