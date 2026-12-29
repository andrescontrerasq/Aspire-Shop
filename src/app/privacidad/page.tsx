import type { Metadata } from "next";
import { AvisoEmpresa } from "@/componentes/legal/AvisoEmpresa";
import { SeccionLegal as Seccion } from "@/componentes/legal/PiezasLegales";
import { MarcoPagina } from "@/componentes/MarcoPagina";
import { entorno } from "@/config/servidor";
import { datosDeLaEmpresa } from "@/legal/empresa";

// BORRADOR para revisión manual (PR): el texto describe lo que la tienda hace hoy y debe revisarlo
// un abogado antes de publicar. Actualizada con
// las cuentas (W4), «Mis compras» (W8) y los puntos (W9); faltan los pedidos y pagos (W5 y W6).

export const metadata: Metadata = {
  title: "Política de privacidad",
  description: "Cómo Aspire trata tus datos personales, según la Ley 29733.",
  alternates: { canonical: "/privacidad" },
};

export default function PaginaPrivacidad() {
  const empresa = datosDeLaEmpresa(entorno);
  return (
    <MarcoPagina>
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8 lg:py-12">
        <h1 className="mb-2 font-display text-3xl font-bold text-aspire-azul sm:text-4xl">
          Política de privacidad
        </h1>
        <p className="mb-6 text-sm text-noche-4">Última actualización: 27 de diciembre de 2026</p>
        <AvisoEmpresa empresa={empresa} />

        <Seccion titulo="Quién es el responsable">
          <p>
            {empresa.completos
              ? `${empresa.razonSocial} (RUC ${empresa.ruc}), con domicilio en ${empresa.domicilio}, es la titular del banco de datos y responsable del tratamiento. Puedes escribirnos a ${empresa.correo}.`
              : "La empresa titular de la tienda es la responsable del tratamiento de tus datos personales."}{" "}
            Tratamos tus datos conforme a la Ley 29733, Ley de Protección de Datos Personales, y su
            reglamento.
          </p>
        </Seccion>

        <Seccion titulo="Qué datos recogemos">
          <p>Solo recogemos lo necesario:</p>
          <ul className="list-disc pl-6">
            <li>
              <strong>Al navegar:</strong> no pedimos datos personales. Lo que buscas en la tienda
              no se guarda ni se registra.
            </li>
            <li>
              <strong>Carrito:</strong> una cookie propia guarda solo los productos y cantidades que
              elegiste, sin datos tuyos.
            </li>
            <li>
              <strong>Libro de Reclamaciones:</strong> nombre, documento de identidad, domicilio,
              correo, teléfono (opcional), datos del producto o servicio y el detalle de tu reclamo
              o queja. Si eres menor de edad, también el nombre de tu padre, madre o apoderado.
            </li>
            <li>
              <strong>Tu cuenta:</strong> nombre, correo y contraseña (la guardamos cifrada, nunca
              en claro). Si quieres, también tu documento (DNI o RUC) y tus direcciones de entrega
              con un celular de contacto. Registramos cuándo aceptaste esta política y si aceptaste
              recibir ofertas.
            </li>
            <li>
              <strong>Mis compras:</strong> si pides ver tu historial, usamos tu documento para
              buscar tus compras en el sistema de gestión de la empresa y enviamos un código al
              correo que ya tenías registrado. La tienda web no guarda ese código ni tus compras:
              las consulta cada vez que entras. Puedes dejar de verlas cuando quieras.
            </li>
            <li>
              <strong>Mis puntos:</strong> si te inscribes en el programa, el sistema de gestión de
              la empresa registra cuándo aceptaste los términos y tu saldo de puntos. La tienda web
              consulta ese saldo cada vez que entras y, si usas puntos en un pedido, guarda cuántos
              usaste solo hasta que ese pedido se paga, vence o se cancela.
            </li>
            <li>
              <strong>Cuando habilitemos las compras:</strong> los datos del pedido. Esta política
              se actualizará antes.
            </li>
          </ul>
          <p>
            Nunca guardamos datos de tu tarjeta: el pago, cuando exista, se hará en los campos de la
            pasarela de pago.
          </p>
        </Seccion>

        <Seccion titulo="Para qué los usamos">
          <p>
            Usamos tus datos para atender tu reclamo o queja y responderte, para crear y mantener tu
            cuenta, para mostrarte tus compras y tus puntos si lo pides, y para cumplir las
            obligaciones que la ley nos impone. Solo te escribimos para ofrecerte novedades si
            marcaste esa opción, y puedes retirarla cuando quieras desde «Mi cuenta». No los usamos
            para publicidad y no los vendemos. Para cada uso distinto te pediremos tu consentimiento
            de forma expresa.
          </p>
        </Seccion>

        <Seccion titulo="Con quién los compartimos">
          <p>
            No compartimos tus datos con terceros, salvo que la ley lo exija o una autoridad nos lo
            ordene. Cuando existan compras, compartiremos con el sistema de gestión de la empresa
            solo lo necesario para atender tu pedido, y con la pasarela de pago solo lo que el pago
            requiera.
          </p>
        </Seccion>

        <Seccion titulo="Tus derechos">
          <p>
            Puedes pedir acceso, rectificación, cancelación u oposición sobre tus datos (derechos
            ARCO) y retirar tu consentimiento cuando quieras.{" "}
            {empresa.completos
              ? `Escríbenos a ${empresa.correo} indicando tu nombre y documento, y qué derecho quieres ejercer.`
              : "Escríbenos al correo de contacto de la empresa indicando tu nombre y documento, y qué derecho quieres ejercer."}{" "}
            Si no estás conforme con la respuesta, puedes acudir a la Autoridad Nacional de
            Protección de Datos Personales.
          </p>
        </Seccion>

        <Seccion titulo="Cuánto tiempo los conservamos">
          <p>
            Conservamos los datos de un reclamo el tiempo que exija la normativa de protección al
            consumidor y, pasado ese plazo, los eliminamos o anonimizamos. Los datos de tu cuenta
            los conservamos mientras la tengas; si la eliminas desde «Mi cuenta», se borran tus
            datos, tus direcciones y tus preferencias.
          </p>
        </Seccion>

        <Seccion titulo="Cookies">
          <p>
            Usamos solo la cookie del carrito, que es necesaria para que funcione. No usamos cookies
            de publicidad ni de seguimiento.
          </p>
        </Seccion>

        <Seccion titulo="Cambios a esta política">
          <p>
            Si cambiamos esta política, publicaremos la nueva versión aquí con su fecha. Si el
            cambio afecta cómo usamos tus datos, te lo avisaremos antes.
          </p>
        </Seccion>
      </div>
    </MarcoPagina>
  );
}
