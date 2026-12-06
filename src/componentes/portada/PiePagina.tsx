import Link from "next/link";
import { Logo } from "@/componentes/Logo";
import { entorno } from "@/config/servidor";
import { contactoDeLaTienda, enlaceWhatsApp } from "@/contacto/contacto";
import { datosDeLaEmpresa } from "@/legal/empresa";

// Algunas páginas enlazadas aún no existen (ayuda y tiendas). Privacidad y el Libro de
// Reclamaciones (obligatorio en Perú) ya están.
const COLUMNAS = [
  {
    titulo: "Ayuda",
    enlaces: [
      { texto: "Envíos y recojo", ruta: "/ayuda/envios" },
      { texto: "Cambios y devoluciones", ruta: "/ayuda/cambios" },
      { texto: "Guía de tallas", ruta: "/ayuda/tallas" },
    ],
  },
  {
    titulo: "Aspire",
    enlaces: [
      { texto: "Nuestras tiendas", ruta: "/tiendas" },
      { texto: "Política de privacidad", ruta: "/privacidad", prefetch: true },
      { texto: "Libro de Reclamaciones", ruta: "/libro-de-reclamaciones", prefetch: true },
    ],
  },
] as const;

export function PiePagina() {
  const empresa = datosDeLaEmpresa(entorno);
  const { whatsapp, redes } = contactoDeLaTienda(entorno);
  const hayContacto = whatsapp !== null || redes.length > 0;
  return (
    <footer className="bg-aspire-noche text-aspire-lavanda">
      <div className="mx-auto max-w-7xl px-4 pt-14 pb-8 sm:px-8 lg:px-14">
        <div className="flex flex-wrap gap-10 lg:gap-12">
          <div className="flex flex-[1_1_260px] flex-col gap-4">
            <Logo color="blanco" ancho={140} />
            <p className="max-w-xs text-sm leading-relaxed text-indigo-4">
              Artículos deportivos en Lima. Desafía los límites.
            </p>
          </div>
          {COLUMNAS.map((columna) => (
            <nav key={columna.titulo} aria-label={columna.titulo} className="flex-[1_1_160px]">
              <h2 className="mb-3 font-display text-base font-bold text-white">{columna.titulo}</h2>
              <ul className="flex flex-col gap-2.5 text-sm">
                {columna.enlaces.map((enlace) => (
                  <li key={enlace.ruta}>
                    <Link
                      prefetch={"prefetch" in enlace ? enlace.prefetch : false}
                      href={enlace.ruta}
                      className="hover:text-white hover:underline"
                    >
                      {enlace.texto}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
          {hayContacto ? (
            <nav aria-label="Contacto" className="flex-[1_1_160px]">
              <h2 className="mb-3 font-display text-base font-bold text-white">Contacto</h2>
              <ul className="flex flex-col gap-2.5 text-sm">
                {whatsapp ? (
                  <li>
                    <a
                      href={enlaceWhatsApp(whatsapp, "Hola, quiero hacer una consulta.")}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-white hover:underline"
                    >
                      WhatsApp<span className="sr-only"> (se abre en una pestaña nueva)</span>
                    </a>
                  </li>
                ) : null}
                {redes.map((red) => (
                  <li key={red.nombre}>
                    <a
                      href={red.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-white hover:underline"
                    >
                      {red.nombre}
                      <span className="sr-only"> (se abre en una pestaña nueva)</span>
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
        {empresa.completos ? (
          <address className="mt-10 border-t border-noche-3 pt-5 text-[13px] text-indigo-4 not-italic">
            {empresa.razonSocial} · RUC {empresa.ruc}
            <br />
            {empresa.domicilio} ·{" "}
            <a href={`mailto:${empresa.correo}`} className="hover:text-white hover:underline">
              {empresa.correo}
            </a>
          </address>
        ) : null}
        <p
          className={`${empresa.completos ? "mt-4" : "mt-10 border-t border-noche-3 pt-5"} text-[13px] text-indigo-4`}
        >
          © Aspire · Precios en soles (S/) con IGV
        </p>
      </div>
    </footer>
  );
}
