import type { Metadata } from "next";
import { AvisoEmpresa } from "@/componentes/legal/AvisoEmpresa";
import {
  EncabezadoLegal,
  PorConfirmar,
  SeccionLegal as Seccion,
} from "@/componentes/legal/PiezasLegales";
import { MarcoPagina } from "@/componentes/MarcoPagina";
import { entorno } from "@/config/servidor";
import { datosDeLaEmpresa } from "@/legal/empresa";

// BORRADOR para revisión manual (PR): describe solo lo decidido en la spec de la tienda. Debe
// revisarlo un abogado y completarse antes de habilitar compras (W5 y W6).

export const metadata: Metadata = {
  title: "Términos y condiciones",
  description: "Condiciones de uso de la tienda virtual de Aspire.",
  alternates: { canonical: "/terminos-y-condiciones" },
};

export default function PaginaTerminos() {
  const empresa = datosDeLaEmpresa(entorno);
  return (
    <MarcoPagina>
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8 lg:py-12">
        <EncabezadoLegal titulo="Términos y condiciones" actualizado="12 de diciembre de 2026" />
        <AvisoEmpresa empresa={empresa} />

        <Seccion titulo="Quiénes somos">
          <p>
            {empresa.completos
              ? `Esta tienda es operada por ${empresa.razonSocial} (RUC ${empresa.ruc}), con domicilio en ${empresa.domicilio}. Puedes escribirnos a ${empresa.correo}.`
              : "Esta tienda es operada por la empresa titular, cuyos datos completos se publicarán aquí."}{" "}
            Al usar la tienda aceptas estas condiciones.
          </p>
        </Seccion>

        <Seccion titulo="Productos, precios y disponibilidad">
          <p>
            Los precios están en soles (S/). Lo que ves en la tienda es una copia de nuestro sistema
            de gestión: el precio y la disponibilidad se confirman al momento de comprar y pueden
            cambiar entre tanto. Si algo cambió, te lo mostramos antes de que confirmes el pedido.
            La disponibilidad se muestra por niveles, no por cantidades exactas.
          </p>
        </Seccion>

        <Seccion titulo="Compras y pagos">
          <p>
            Las compras en línea aún no están habilitadas. Cuando lo estén, aquí se describirán los
            medios de pago, la reserva del stock mientras pagas y los comprobantes. Nunca guardamos
            los datos de tu tarjeta: el pago se hace en los campos de la pasarela.
          </p>
        </Seccion>

        <Seccion titulo="Envíos y recojo">
          <p>
            Puedes recibir tu pedido en tu dirección o recogerlo en una de nuestras dos tiendas, sin
            costo de envío. El costo y el plazo del envío dependen de la zona, y en algunas zonas el
            envío es gratis desde cierto monto de compra. El pedido pagado para recojo se guarda 7
            días. Detalles en{" "}
            <a href="/ayuda/envios" className="underline">
              Envíos y recojo
            </a>
            .
          </p>
        </Seccion>

        <Seccion titulo="Cambios y devoluciones">
          <p>
            <PorConfirmar>plazo y condiciones de cambios y devoluciones</PorConfirmar> Mientras
            tanto, aplican tus derechos como consumidor según la ley peruana. Más en{" "}
            <a href="/ayuda/cambios" className="underline">
              Cambios y devoluciones
            </a>
            .
          </p>
        </Seccion>

        <Seccion titulo="Tu cuenta">
          <p>
            Eres responsable de la confidencialidad de tu contraseña y de lo que se haga con tu
            cuenta. Puedes eliminarla cuando quieras desde «Mi cuenta». El tratamiento de tus datos
            está en la{" "}
            <a href="/privacidad" className="underline">
              política de privacidad
            </a>
            .
          </p>
        </Seccion>

        <Seccion titulo="Reclamos">
          <p>
            Contamos con un{" "}
            <a href="/libro-de-reclamaciones" className="underline">
              Libro de Reclamaciones
            </a>{" "}
            virtual. Registra ahí tu reclamo o queja y te responderemos en los plazos que fija la
            ley.
          </p>
        </Seccion>

        <Seccion titulo="Uso de la tienda y propiedad intelectual">
          <p>
            Los textos, fotos y marcas de la tienda pertenecen a la empresa o a sus proveedores. No
            puedes copiarlos con fines comerciales sin autorización, ni usar la tienda para
            actividades ilícitas o que afecten su funcionamiento.
          </p>
        </Seccion>

        <Seccion titulo="Cambios a estos términos">
          <p>
            Si cambiamos estos términos, publicaremos la nueva versión aquí con su fecha. Se
            aplicará a las compras hechas desde esa fecha.
          </p>
        </Seccion>
      </div>
    </MarcoPagina>
  );
}
