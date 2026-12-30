# Pendientes en el ERP (para una sesión del ERP)

**Actualizado:** 2026-12-29. Desde `Aspire-Shop` el ERP es solo de lectura: nada de esto se hace aquí. Es la lista para llevar a una sesión de `Aspire-ERP`.

## 1. Lo que falta

Ya entregados por el ERP: contrato, eventos, API (disponibilidad, instantánea, fotos, reconciliación, envío, pedidos, pago, «Mis compras», puntos y locales de recojo).

1. **Al publicar:** ERP en el VPS con comprobantes reales y una semana estable.
2. **Encender `pedido_anonimizado`:** con esta versión de la tienda ya publicada, poner `TIENDA_ACEPTA_PEDIDO_ANONIMIZADO=si` en el worker del ERP. Hasta entonces los avisos quedan retenidos.

## 2. Aclaraciones o cambios que la tienda necesita en la spec

Los encontró el trabajo de la tienda; la spec los menciona sin cerrarlos.

1. **Formato del lote de eventos.** La sección 4.5 dice «hasta 100 por envío» a `POST /api/eventos`, pero solo define el sobre de **un** evento. El receptor acepta un sobre por solicitud. Sugerencia: arreglo de sobres, una sola firma sobre el cuerpo y una respuesta por evento.
2. **Campos nuevos del evento `producto`** (decididos con Andrés el 2026-11-29; el ERP manda lo que **es** el producto, la tienda decide cómo se **ve**). Hoy el contrato (`packages/contratos`, W1a) no los trae:
   - **`deportes`** (uno o varios, de una lista que mantiene `admin`). Reemplaza el punto del deporte: las categorías del ERP dicen **qué es** (Calzado → Zapatillas) y el deporte es un atributo aparte, porque un mismo polo sirve para Running y Training. Es el menú principal de la tienda.
   - **`publico`**: `hombre`, `mujer`, `nino`, `nina` o `unisex`. El menú tiene Mujer y Hombre y es el primer filtro de una tienda deportiva; no se deduce de la categoría.
   - **`publicado_desde`** (fecha y hora): la tienda calcula sola la etiqueta «Nuevo» (por ejemplo, 30 días) y desaparece sin que nadie la quite.
3. **Precio anterior y ofertas** (decidido 2026-11-29: va en la primera versión). El evento `precio` solo trae el precio vigente. Falta `precio_anterior` (`Monto`, anulable) para mostrar «S/ 99.90 → S/ 79.90» y la etiqueta «Oferta». Debe ser un precio **realmente cobrado** antes (regla de INDECOPI): el ERP ya guarda el historial de precios, así que lo calcula él y lo publica solo si existió; si no, `null`. Decidir también si «Oferta» es un precio rebajado, una liquidación o un cupón (los cupones no viajan en eventos).
4. **Etiqueta «Nuevo»:** queda cubierta por `publicado_desde` (punto 2).
5. **Deporte:** queda cubierto por `deportes` (punto 2). Mientras no llegue, la tienda navega por el árbol de categorías del ERP.
6. **Dirección de la ficha (URL).** La ficha usa el código del producto (`/producto/<código>`). La spec no define un `slug`. Decidir si basta el código o se agrega un nombre amigable para SEO.
7. **Códigos de SKU.** Confirmar que el código del producto y del SKU son estables (no cambian al editar), porque van en la URL y en el carrito.

Ya resueltos en la spec (secciones 9 y 10, decididos 2026-11-28), solo falta construirlos en la W5: **cupones y descuentos** y **costo de envío**.

### Ubigeos de provincia (2026-12-25)

El contrato (`ubigeos.ts`) solo trae los distritos de Lima y Callao. La tienda usa la lista del INEI 2022 (1891 distritos, `src/ubigeo/`) y manda en el pedido el distrito real. El ERP hoy solo valida el departamento fuera de Lima y Callao y no tiene de dónde sacar el nombre del distrito para mostrar el pedido (`pedido-web.md` 7.1 dice «desde su tabla de ubigeos»). Decidir si la lista pasa a `packages/contratos` para que los dos usen la misma.

### Límites del pago (2026-12-25)

La API admite, para toda la tienda, 20 formularios de pago y 120 consultas de estado por minuto. La tienda espacia sus consultas (hasta 6 por pago en 51 segundos), así que unas 20 personas pagando en el mismo minuto llegan al tope. Revisar antes de una campaña.

### Línea de envío gratis en la venta web (2026-12-27)

Con un cupón de envío gratis, la venta web **no** guarda la línea de envío en S/ 0.00 (visto en la prueba local; `servicio-pago-web.ts`). `pago-web.md` (P11) lo pide así, pero `cupones.md` (P23, P24 y CU-11) y `tienda.md` 9.2 dicen que la venta la guarda con motivo `cupon`. El comprobante sale bien y `pedido_web` conserva `costo_envio` y `descuento_envio`; un reporte hecho desde `venta_linea` no vería ese envío regalado. Decidir cuál vale y alinear documentos o código.

### Espera del código de «Mis compras» (2026-12-27)

El worker envía los correos una vez por minuto, así que el código puede tardar hasta un minuto en salir y vence a los 10. La pantalla lo avisa. Si se quiere más rápido, el correo del código tendría que salir apenas se pide.

### Puntos en la web (2026-12-27)

1. **Retirarse del programa.** Los términos dicen «Puedes retirarte cuando quieras», pero la API no tiene cómo hacerlo desde la web. Agregar la ruta o aclarar en los términos por dónde se pide.
2. **Estado del canje.** `GET /v1/pedidos/{id}` no dice si el pedido tiene puntos reservados ni el total con el canje. La tienda guarda una copia para mostrarla al recargar; si se pierde una respuesta no puede averiguarlo y suelta los puntos. Bastaría con agregar `canje` y `total_a_pagar` a esa respuesta o a una propia del canje.
3. **Canje con el pago abierto.** El ERP deja reservar o quitar puntos después de entregar un formulario de pago con el monto anterior; un cobro así quedaría «a revisar». La tienda lo impide de su lado; conviene que el ERP también lo rechace.
4. **Cobro «a revisar»: hecho en los dos lados, sin publicar (2026-12-29).** El ERP dice en `GET /v1/pedidos/{id}` qué pasó con el pago, no entrega otro formulario mientras haya un cobro sin devolver y le escribe a la clienta (`pago-web.md`, sección 12). La tienda ya lo muestra, y se probaron juntos con una copia del ERP real (`docs/guias/prueba-conjunta.md`). **Orden: primero se publica la tienda y después la API del ERP.** La copia del contrato es la de `fbd5840`: la siguiente trae el evento `pedido_anonimizado`, que la tienda aún no procesa (rechazaría el lote donde venga), así que se sincroniza con ese trabajo. El ERP lo retiene mientras no tenga `TIENDA_ACEPTA_PEDIDO_ANONIMIZADO=si`: no activarlo antes de publicar ese cambio en la tienda.
   - **Caso raro por decidir, confirmado el 2026-12-29 con el ERP real:** con dos cobros del mismo pedido, uno `atendido` y otro `devuelto` después, el ERP responde `devuelto` (el último) pero niega otro formulario con `pago_recibido`. La tienda invita a pagar, el botón la devuelve a la misma pantalla y queda dando vueltas; no se le cobra. Propuesta: que `atendido` gane a `devuelto` (cambia la regla 8 de la sección 12: lo aprueba Andrés).
5. **Términos del programa:** siguen como borrador (`borrador-2026-12-15`).

### Factura en la web (2026-12-29, **importa antes de cobrar dinero real**)

Visto en una copia del ERP (`f76a1c4`) con la pasarela simulada:

1. **Recojo con factura: se cobra y no se confirma.** La factura exige la dirección del cliente, pero un recojo no la manda (el contrato no la admite). Si el RUC no tiene una ficha con dirección, el cobro queda «a revisar» con `DIRECCION_REQUERIDA` y el pedido sigue en `esperando_pago`. Propuesta: agregar `direccion_fiscal` a `comprobante` de tipo `factura` en `solicitudPedido`, y rechazar al crear el pedido una factura que no se podrá emitir, no después de cobrar. Mientras tanto la tienda solo ofrece boleta en el recojo; al corregirlo se vuelve a permitir la factura (`src/pedidos/formulario.ts` y `FormularioPedido.tsx`).
2. **Envío con factura: usa la dirección de entrega** como dirección del cliente en la ficha y la factura. Puede no ser la dirección fiscal del RUC. El mismo campo lo resuelve; confirmarlo con el contador.

## 3. Configuración compartida entre los dos

- **Secreto de firma de eventos:** un secreto compartido (mínimo 32 caracteres) distinto del token de la API. La tienda lo lee de `EVENTOS_SECRETO_ACTUAL` y acepta `EVENTOS_SECRETO_ANTERIOR` durante la rotación. El ERP firma con `Aspire-Firma: t=<segundos>,v1=<hex>` (HMAC-SHA256 de `t + "." + cuerpo`).
- **Dirección del receptor:** `POST <SITE_URL>/api/eventos`. Hasta publicar, solo local.
- **Token de servicio** de la API (hash en el ERP, `Authorization: Bearer` en la tienda), con rotación de dos tokens.
- **Límite de búsquedas por IP:** la tienda toma la IP del visitante de `x-forwarded-for`, contando desde la derecha (`PROXIES_CONFIABLES`, 1 con solo Caddy; 2 si hay un CDN delante de Caddy). Caddy debe **sobrescribir** esa cabecera con la IP real que ve (y el CDN, la suya) en vez de conservar la que manda el cliente; si no, el límite se puede esquivar. Revisarlo al desplegar. Los límites se ajustan con `BUSQUEDA_LIMITE_POR_MINUTO` y `BUSQUEDA_LIMITE_GLOBAL_POR_MINUTO`.
- **Eventos en Caddy:** se aceptan por su firma, no por la IP: el ERP sale del mismo servidor y Caddy podría verlo con una IP interna de Docker.

### Sitio de la tienda en el Caddy del ERP (2026-12-29)

La tienda ya se puede instalar en el mismo VPS ([guía](guias/despliegue.md)), pero Caddy es del ERP y hoy solo conoce el ERP y su API. En una sesión del ERP:

1. Copiar `infra/caddy/tienda.caddy` de aquí como `infra/caddy/sitios/web.caddy` (`tienda.caddy` ya existe allá y es la API).
2. En el `Caddyfile`, importarlo con otra variable, apagado por defecto: `import sitios/{$SITIO_WEB:apagada}.caddy`.
3. Pasar a `caddy` en el Compose: `SITIO_WEB`, `TIENDA_HOST` (`aspire.com.pe`) y `TIENDA_VISITAS` (las IP de Aspire; `0.0.0.0/0` al publicar).
4. No cambiar el nombre de la red `borde_tienda`: la tienda se conecta a ella como `aspire_borde_tienda`.
5. Agregar a su guía: la tienda se enciende después del ERP, y el servidor pasa a 4 vCPU y 8 GB antes.

## 4. Decisiones de Andrés que siguen abiertas

- **Credenciales de prueba de Izipay** (pasarela decidida el 2026-12-09): para el formulario real.
- **Correo transaccional:** antes de la W2 publicada (el dominio `aspire.com.pe` ya está comprado y en Cloudflare).
- **Número de WhatsApp** de la tienda: los botones son marcadores.
- **Fotografía profesional** y **logo en SVG**: la maqueta usa marcadores.
- **Preguntas de puntos:** antes de la E7.
- **Pedidos por mensaje (E5b):** cuántas personas atienden y cuántos pedidos por semana.
