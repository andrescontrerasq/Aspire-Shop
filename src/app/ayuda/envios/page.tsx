import type { Metadata } from "next";
import {
  EncabezadoLegal,
  PorConfirmar,
  SeccionLegal as Seccion,
} from "@/componentes/legal/PiezasLegales";
import { MarcoPagina } from "@/componentes/MarcoPagina";

export const metadata: Metadata = {
  title: "Envíos y recojo",
  description: "Cómo recibir o recoger tu pedido de Aspire.",
  alternates: { canonical: "/ayuda/envios" },
};

export default function PaginaEnvios() {
  return (
    <MarcoPagina>
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8 lg:py-12">
        <EncabezadoLegal titulo="Envíos y recojo" actualizado="12 de diciembre de 2026" />

        <Seccion titulo="Recojo en tienda">
          <p>
            Puedes recoger tu pedido en cualquiera de nuestras dos tiendas, sin costo de envío. Tu
            pedido pagado se guarda 7 días: al quinto día te lo recordamos y, si al séptimo no lo
            recogiste, se cancela y te devolvemos el dinero.
          </p>
        </Seccion>

        <Seccion titulo="Envío a domicilio">
          <p>
            El costo y el plazo dependen de la zona de entrega. En algunas zonas el envío es gratis
            desde cierto monto de compra, medido sobre tus productos después del cupón.
          </p>
          <p>
            <PorConfirmar>tarifas, zonas y plazos de entrega</PorConfirmar> Se mostrarán aquí y en
            el carrito cuando se habiliten las compras.
          </p>
        </Seccion>
      </div>
    </MarcoPagina>
  );
}
