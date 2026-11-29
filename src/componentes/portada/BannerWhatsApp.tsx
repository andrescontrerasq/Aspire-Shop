// El número de WhatsApp aún no está definido: el botón queda como marcador, sin enlace.
export function BannerWhatsApp() {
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
        <span className="inline-flex h-13 items-center rounded-full bg-aspire-azul px-7 font-bold text-white">
          WhatsApp [número por definir]
        </span>
      </div>
    </section>
  );
}
