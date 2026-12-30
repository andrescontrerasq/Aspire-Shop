import type { Metadata } from "next";
import { AvisoEmpresa } from "@/componentes/legal/AvisoEmpresa";
import { PorConfirmar, SeccionLegal as Seccion } from "@/componentes/legal/PiezasLegales";
import { MarcoPagina } from "@/componentes/MarcoPagina";
import { entorno } from "@/config/servidor";
import { datosDeLaEmpresa } from "@/legal/empresa";

// BORRADOR para revisión manual: describe lo que hacen la tienda y el sistema de gestión con cada dato
// (cuentas, compras, puntos, pedidos, pagos y recojo) y debe revisarlo un abogado antes de publicar.
// Al cambiar el texto se cambia también `VERSION_POLITICA_PRIVACIDAD`. Lo que no está decidido sale
// como «Por confirmar». Los plazos de las copias salen de `docs/guias/despliegue.md` (tienda) y de
// `docs/despliegue.md` del ERP: bloqueo de 35 y 365 días, y borrado al día siguiente.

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
        <p className="mb-6 text-sm text-noche-4">
          Última actualización: 29 de diciembre de 2026 · Borrador pendiente de revisión
        </p>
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
              <strong>Carrito:</strong> una cookie propia guarda los productos y cantidades que
              elegiste y, si los usas, tu cupón y si prefieres envío o recojo. No lleva datos tuyos.
            </li>
            <li>
              <strong>Favoritos:</strong> los productos que marcas con el corazón. Sin cuenta, se
              guardan en una cookie propia de tu navegador; con cuenta, en ella. Al iniciar sesión,
              los del navegador pasan a tu cuenta.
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
              recibir ofertas. Por seguridad, también la dirección IP y el navegador con los que
              inicias sesión.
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
              <strong>Tu pedido:</strong> nombre, documento, correo, celular, los productos que
              compras y si quieres boleta o factura (con RUC y razón social). También registramos
              cuándo aceptaste que usemos tus datos para ese pedido.
            </li>
            <li>
              <strong>Envío a domicilio:</strong> además, la dirección, la referencia y el celular
              de contacto para la entrega.
            </li>
            <li>
              <strong>Recojo en tienda:</strong> además, la tienda que elegiste. No usamos tu
              dirección. El celular es para comunicarnos contigo sobre ese pedido.
            </li>
            <li>
              <strong>Tu pago:</strong> el monto, la fecha, el resultado, el número de operación, la
              marca de la tarjeta y sus últimos cuatro dígitos.
            </li>
          </ul>
          <p>
            El número completo de tu tarjeta, su vencimiento y su código de seguridad los escribes
            en los campos de la pasarela de pago: no pasan por nuestros sistemas ni los guardamos.
          </p>
          <p>
            Los datos marcados como opcionales puedes no darlos. Sin los demás no podemos crear tu
            cuenta, atender tu reclamo o preparar, cobrar y entregar tu pedido.
          </p>
        </Seccion>

        <Seccion titulo="Para qué los usamos">
          <p>
            Usamos tus datos para crear y mantener tu cuenta; para reservar, cobrar, preparar y
            entregar tu pedido; para emitir tu boleta o factura; para escribirte sobre ese pedido
            (pago, despacho, recojo, cancelación o devolución); para atender cambios, devoluciones y
            reclamos; para mostrarte tus favoritos, y tus compras y tus puntos si lo pides; para
            prevenir accesos indebidos, y para cumplir las obligaciones que la ley nos impone.
          </p>
          <p>
            Solo te escribimos para ofrecerte novedades si marcaste esa opción, y puedes retirarla
            cuando quieras desde «Mi cuenta». Comprar no la activa. No vendemos tus datos. Para cada
            uso distinto te pediremos tu consentimiento de forma expresa.
          </p>
        </Seccion>

        <Seccion titulo="Con quién los compartimos">
          <p>Solo con quienes hacen falta para atenderte, y solo lo necesario:</p>
          <ul className="list-disc pl-6">
            <li>
              <strong>Nuestras tiendas y nuestro sistema de gestión:</strong> los datos de tu
              pedido, para prepararlo y entregarlo.
            </li>
            <li>
              <strong>Izipay, la pasarela de pago:</strong> el monto, el número de tu pedido y tu
              correo. No le enviamos tu documento, tu celular ni tu dirección. Los datos de la
              tarjeta los recibe directamente de ti.
            </li>
            <li>
              <strong>Nubefact y la SUNAT:</strong> los datos de tu boleta o factura, para emitirla
              y declararla.
            </li>
            <li>
              <strong>El courier o motorizado:</strong> en un envío a domicilio, el nombre, la
              dirección, la referencia y el celular de quien recibe.
            </li>
            <li>
              <strong>Resend, el servicio que envía nuestros correos:</strong> tu correo y el
              contenido del mensaje.
            </li>
            <li>
              <strong>El proveedor de nuestros servidores y copias de seguridad:</strong> guarda los
              datos por encargo nuestro. <PorConfirmar>proveedores</PorConfirmar>
            </li>
          </ul>
          <p>
            Algunos de estos proveedores guardan la información fuera del Perú.{" "}
            <PorConfirmar>países</PorConfirmar>
          </p>
          <p>También los entregamos si la ley lo exige o una autoridad competente lo ordena.</p>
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
          <ul className="list-disc pl-6">
            <li>
              <strong>Tu cuenta:</strong> mientras la tengas. Si la eliminas desde «Mi cuenta», la
              tienda web borra tus datos, tus direcciones, tus favoritos, tus preferencias y su
              copia de tus pedidos.
            </li>
            <li>
              <strong>Boletas, facturas y notas de crédito:</strong> el tiempo que exige la ley, con
              los datos que llevan impresos, aunque elimines tu cuenta o pidas que borremos tus
              datos.
            </li>
            <li>
              <strong>Tus pedidos y tu ficha en nuestro sistema de gestión:</strong> no se borran al
              eliminar tu cuenta. Si nos pides cancelar tus datos, retiramos tu nombre, contacto y
              dirección, y quedan solo los productos y los montos. Antes deben estar cerrados tus
              pedidos en curso. <PorConfirmar>plazo si no lo pides</PorConfirmar>
            </li>
            <li>
              <strong>Los correos que te enviamos sobre un pedido:</strong> borramos tu dirección de
              correo de nuestro registro de envíos a los 180 días.
            </li>
            <li>
              <strong>Reclamos:</strong> el tiempo que exija la normativa de protección al
              consumidor. Pasado ese plazo, los eliminamos o anonimizamos.
            </li>
            <li>
              <strong>Copias de seguridad:</strong> están cifradas, y lo que borramos puede seguir
              en ellas hasta que se eliminan. Las de la tienda web (tu cuenta y tus reclamos) se
              eliminan a los 36 días. En nuestro sistema de gestión (tus pedidos, tu ficha y tus
              comprobantes), las diarias también, y guardamos una copia al mes durante un año.
            </li>
          </ul>
        </Seccion>

        <Seccion titulo="Cookies">
          <p>
            Usamos solo cookies necesarias para que la tienda funcione: las del carrito, que duran
            30 días; la de tus favoritos, que dura 6 meses desde el último cambio, y la de tu
            sesión, que se vence tras 7 días sin uso. No usamos cookies de publicidad ni de
            seguimiento.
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
