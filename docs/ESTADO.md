# Estado

**Actualizado:** 2026-12-30 · **Etapa:** catálogo, reconciliación, fotos, cuentas (W4), cupón, envío y recojo en tienda, pedido (W5), pago con el simulador (W6), «Mis compras» (W8), puntos (W9), endurecimiento (W10), favoritos y la instalación de producción, hechos en local; nada probado en un VPS real. El pedido sigue apagado y nada está publicado.

## Hecho

- Reglas del proyecto en `CLAUDE.md`; marca resumida en `docs/marca/marca.md`.
- Bases de metodología: guías de TDD, seguridad, flujo y contrato. ADR 0001, 0002, 0004, 0005 y 0006 aceptadas (2026-11-28); la 0003 también (2026-11-28), tras aceptar el ERP la 0019 y la spec `tienda.md` (puerta W0 → W1 cumplida).
- Esqueleto: Next.js 16, TypeScript estricto, Tailwind con tokens de marca, fuentes propias, CSP con nonce y cabeceras de seguridad, entorno validado con Zod, módulo `dinero`, PostgreSQL + Drizzle con registro idempotente de eventos, contrato con prueba de paridad (vacío), robots y sitemap, Vitest, Playwright (escritorio y móvil) y CI.
- Receptor de eventos del ERP (`POST /api/eventos`): firma HMAC con ventana de 5 minutos y dos secretos, idempotencia por `id` y por `version` de cada (tipo, entidad), rechazos 422 registrados solo con rutas y sin costos. El contenido de `datos` aún no se interpreta ni se aplica al catálogo. Probado contra la ruta real con la base en marcha.
- Script `pnpm contrato:sincronizar` y `pnpm contrato:verificar` para copiar el contrato desde el ERP (PR #6).
- Ficha de producto `/producto/[codigo]` con datos de ejemplo (`src/catalogo/`): color y talla por enlaces con parámetros validados, niveles de disponibilidad (nunca cantidades), «Precio por confirmar» y WhatsApp como marcador. Las tarjetas de la portada enlazan a ella. El proxy responde 400 a rutas con `%` mal formado (Next daba 500).
- Listado por deporte `/deportes/[deporte]` (lee la base): filtros de talla, color, marca y público (Hombre, Mujer, Niño, Niña; lo unisex entra en todos), rango de precio en soles (formulario GET, extremos incluidos, SKU agotado o sin precio no cuenta) y orden (Destacados, A–Z, precio de menor a mayor y de mayor a menor), todo con parámetros validados con Zod. El orden y el rango de precio solo se ofrecen si algún producto tiene precio del ERP; los productos sin precio van al final al ordenar. Panel plegable en móvil; la tarjeta abre la ficha con la talla y el color elegidos.
- Páginas de público `/mujer` y `/hombre`: todos los deportes con lo del público y lo unisex, con los mismos filtros (el público lo fija la ruta; `?publico=` se ignora). El listado es un solo componente (`ListadoProductos`) compartido con el de deportes.
- Listados `/productos` (todo), `/novedades` (etiqueta «Nuevo») y `/ofertas` (con precio anterior; un producto nuevo y rebajado sale solo en ofertas), con los mismos filtros; sin productos muestran el estado vacío, no un 404. Índice `/deportes` con los deportes que tienen productos. Página 404 con la marca y sin indexar. La portada ya no enlaza a `/coleccion`: «Comprar ahora» va a `/productos` y «Ver novedades» a `/novedades`. El sitemap incluye los listados.
- Carrito (`/carrito`): cookie HttpOnly con solo SKU y cantidad (máximo 50 líneas y 10 por línea), acciones del servidor como formularios, botón «Agregar al carrito» en la ficha y contador en la cabecera. Total «por confirmar» mientras el ERP no envíe precios; un SKU agotado se muestra como «Ya no disponible» y no suma. El pago, el cupón, el envío y la confirmación con el ERP quedan para la W1c, la W5 y la W6.
- Búsqueda (`/buscar`): sin tildes ni mayúsculas, por inicio de palabra, con sinónimos del uso común y orden por relevancia (nombre, código, marca, deporte, color, descripción); `q` validado y acotado; no se guarda ni se registra lo buscado; resultados con `noindex` y en `robots.txt`. Límite de 30 búsquedas por minuto por IP y 600 en total, con `429` y `Retry-After` (en `src/proxy.ts`). Hoy sobre el catálogo de ejemplo; en la W2 pasa a la base.
- Páginas legales (borrador, **revisión manual**): `/privacidad` (Ley 29733) y `/libro-de-reclamaciones` con formulario (campos del formato de INDECOPI, consentimiento explícito, validación con Zod, tabla `reclamos` con número correlativo `R-AAAA-NNNNNN` y constancia sin datos personales ni indexación). Límite de 3 envíos por minuto por IP y 30 en total (`RECLAMOS_LIMITE_*`). Los datos de la empresa (`EMPRESA_RAZON_SOCIAL`, `EMPRESA_RUC`, `EMPRESA_DOMICILIO`, `EMPRESA_CORREO`) salen del entorno; si faltan, las páginas lo avisan. Falta: revisión legal del texto, correo con copia del reclamo (espera el correo transaccional) y plazo de respuesta exacto en la constancia.
- Maqueta de la portada (PR #3): cabecera con menú plegable en móvil, hero, compra por deporte, lo más buscado, banner de WhatsApp y pie con Libro de Reclamaciones. Datos de ejemplo en `src/portada/ejemplo.ts`, sin precios («Precio por confirmar»), marcadores visibles en vez de fotos.
- Fotos de producto, PR 1 (ADR 0008): la tienda descarga la foto principal con `GET /v1/fotos/{id}` (JPEG, SHA-256 igual al del evento, hasta 8 MB), la guarda en una carpeta (`FOTOS_CARPETA`, por defecto `./.datos/fotos`) detrás de una interfaz y la sincroniza en segundo plano al llegar un evento `producto`, en la reconciliación nocturna y con `pnpm fotos:sincronizar`. Se muestran en la ficha, las tarjetas y el carrito (PR 2, ruta `/fotos/<id>-<hash>.jpg` con caché inmutable; el catálogo solo une las fotos ya descargadas, tabla `fotos_en_tienda`). Sin foto sigue el marcador. El adaptador de bucket R2 (`src/fotos/almacen-r2.ts`, PR 3) está hecho; falta configurarlo al publicar.
- Cuentas de clientes, W4 (**revisión manual**): ADR 0007; reglas puras en `src/cuentas` (contraseña, documento, teléfono, dirección, registro); núcleo con Better Auth (`src/cuentas/auth.ts`: verificación de correo, recuperación, sesión en servidor, límites por IP y por correo) y correo detrás de una interfaz con simulador (`src/correo`). Tablas de la migración 0006. Pantallas (entrega 3b): `/cuenta/registrarse`, `/cuenta/ingresar`, `/cuenta/olvide-mi-contrasena`, `/cuenta/nueva-contrasena`, `/cuenta/revisa-tu-correo` y un `/cuenta` mínimo con cierre de sesión; consentimientos en la migración 0007; ruta `/api/auth` acotada a los enlaces del correo. Área «Mi cuenta» (entrega 4): `/cuenta/datos` (nombre, documento DNI/RUC y preferencia de contacto), `/cuenta/direcciones` (alta, edición, predeterminada y eliminar; máximo 10), `/cuenta/eliminar` (con contraseña) y prueba de aislamiento entre cuentas en integración y e2e. La política de privacidad ya describe los datos de la cuenta (versión del texto `2026-12-27`; **falta la revisión legal**). `AUTH_SECRETO` y el correo se configuran en `.env` (ver `.env.example`); en producción hace falta Resend (el dominio ya está comprado).
- Favicon, icono de Apple e imagen para compartir (`src/app/icon.tsx`, `apple-icon.tsx`, `opengraph-image.tsx`): isotipo y logo blancos oficiales sobre el azul de marca, sin texto añadido. Provisionales hasta tener el logo en SVG.
- La ficha muestra «También te puede gustar» (hasta 4): mismo deporte primero, mismo público (lo unisex vale para todos), sin repetir el producto. Sin galería ni guía de tallas aún.
- Accesibilidad: contraste, listas sin `role` que rompa su semántica, encabezados sin saltos y prueba e2e que lo vigila (`e2e/accesibilidad.spec.ts`).
- Contacto público opcional por entorno (`WHATSAPP_NUMERO`, `INSTAGRAM_URL`, `FACEBOOK_URL`, `TIKTOK_URL`): el pie muestra WhatsApp, redes y los datos de la empresa (`EMPRESA_*`) solo si están completos; los botones de WhatsApp de la ficha y la portada abren el chat con un mensaje escrito. Sin datos, quedan como marcadores y nada se inventa.

- Evento `cliente_anonimizado` del ERP (2026-12-16, **revisión manual**): cuando el ERP anonimiza a un titular (derecho de cancelación, `clientes.md` sección 14, CA-P5), la tienda borra su cuenta (`entidad_id` = id de la cuenta) con sus sesiones, acceso, consentimientos, direcciones, documento, enlaces de recuperación pendientes y contadores de intentos por correo (`src/cuentas/anonimizar.ts`). Idempotente; una cuenta que no existe se acepta igual. El registro de pedidos (`pedidos_web`) no guarda documento ni dirección y se borra junto con la cuenta.
- Evento `pedido_anonimizado` del ERP (2026-12-29, **revisión manual**): el titular pide borrar sus datos de un pedido (`clientes.md` 14.8, C30) y la cuenta con la que se compró sigue viva. `pedidos_web` no guarda nombre, documento, correo, teléfono ni dirección; se borra la huella de la solicitud, que sale de esos datos (`src/pedidos/anonimizar.ts`). Idempotente; un pedido que no existe se acepta igual. **Se publica antes de que el ERP lo envíe:** el ERP lo retiene hasta poner `TIENDA_ACEPTA_PEDIDO_ANONIMIZADO=si`, después de publicar esta versión. No se tocan los datos que la dueña guardó en su cuenta ni los reclamos.
- Contrato copiado del ERP (`15c0349`, en paridad): pedido, cancelación, envío, pago, «Mis compras», ubigeos y locales de recojo.
- Carrito con ERP (**revisión manual**): cliente de `POST /v1/disponibilidad` y `POST /v1/envio/cotizacion`, cupón (cookie, límite por IP, montos solo del ERP) y envío o recojo con plazo y total estimado. Sin tarifas guardadas aquí. El cupón se probó contra el ERP real el 2026-12-27 (abajo).

## W5: pedido y reserva (2026-12-25, **revisión manual**)

Fusionado en `main` con la CI en verde (#46, #47, #48 y #49):

- Cliente del ERP para crear y cancelar pedidos, con `Idempotency-Key`.
- Registro del pedido (`pedidos_web`, sin documento, dirección ni montos).
- Direcciones con el distrito real (lista INEI 2022, `src/ubigeo/`).
- Pantalla `/checkout`, **apagada** con `PEDIDOS_WEB_ACTIVOS=false` hasta que exista el pago (W6). Despacho y recojo en tienda (abajo).
- Probado a mano con un ERP simulado (cambio de precio, reserva y cancelación). Factura y cupón probados contra el ERP real el 2026-12-27 (abajo).
- Antes de encenderla: tener el pago, probar contra el ERP real, revisar el texto de `/privacidad` (no menciona los pedidos) y resolver los ubigeos de provincia en el ERP (`pendientes-erp.md`).

## Recojo en tienda (2026-12-28, **revisión manual**)

- `/checkout` ofrece envío o recojo (entra con lo elegido en el carrito). Cada tienda muestra dirección, horario y si tiene todo el pedido; solo se elige una que lo tenga. Se pide un celular, que viaja al ERP y no se guarda en la tienda.
- Las tiendas vienen de `GET /v1/locales` y se guardan 10 minutos en memoria (`src/pedidos/tiendas.ts`): un horario nuevo puede tardar eso en verse.
- El pedido guarda en qué tienda se recoge (`local_recojo_id`). Tras pagar se ve dónde y hasta cuándo recogerlo; al entregarse, «Pedido entregado».
- `/tiendas` muestra esas mismas direcciones y horarios. Un horario vacío en el ERP sale como «por confirmar».
- Si la tienda se agota o se desactiva antes de confirmar, se ofrece otra y se conserva lo escrito.
- Probado el 2026-12-28 contra una copia desechable del ERP real (`761b7ed`: API, worker y base; pasarela simulada): comprar, pagar, correo «listo para recoger» y entrega en TDA1; dos personas por la última unidad; API caída al reservar; recojo vencido a los 7 días con devolución; y tienda desactivada antes de confirmar. Un solo pedido en cada caso. El 2026-12-29 (`f76a1c4`), también con cupón de descuento, y con cupón y puntos juntos: total, cobro, boleta, y devolución si no se recoge (vuelven los puntos; el cupón no, como dice `cupones.md` P14). Un cupón de envío gratis se rechaza con su motivo y sin crear el pedido.
- **Falla encontrada, antes de cobrar dinero real:** en un recojo con factura el pago se cobra, pero el ERP no puede emitirla y el pedido queda sin confirmar. Mientras tanto la tienda solo ofrece boleta en el recojo. Ver «Factura en la web» en [`pendientes-erp.md`](pendientes-erp.md).

## Favoritos (2026-12-29)

- Un corazón en cada tarjeta y en la ficha guarda el producto (no la talla ni el color); `/favoritos` los muestra, el más reciente primero, con el precio y la etiqueta actuales. Funciona sin JavaScript y sin cuenta. No toca el ERP.
- Se guardan los códigos en una cookie `HttpOnly` (`src/favoritos/lista.ts`): hasta 50, por 6 meses desde el último cambio. Uno retirado del catálogo no se muestra y cede su lugar si la lista se llena; uno agotado sí, y lo dice.
- Con sesión se guardan en la cuenta (tabla `favoritos`, migración `0016`) y se ven en cualquier equipo. Al ingresar, los del navegador pasan a la cuenta y salen de la cookie; lo que no entra (cuenta llena o producto retirado) se queda en el navegador. Se borran con la cuenta.
- En celular, «Mi cuenta» y «Favoritos» van dentro del menú.

## Fichas al compartir (2026-12-29)

- Al enviar una ficha por WhatsApp o redes salen el nombre, la descripción y la foto del color del enlace; sin foto, el logo. No lleva el precio: la vista previa se queda guardada en el chat y podría quedar desactualizada (`src/seo/ficha.ts`).
- Para Google, la ficha declara cada talla y color con su precio y disponibilidad. Sin precio del ERP no se declara nada.
- Al publicar: probar un enlace real en WhatsApp y una ficha en la prueba de resultados enriquecidos de Google.

## W6: pago con el simulador (2026-12-25, **revisión manual**)

- El ERP fija el monto, verifica la firma, recibe el aviso de la pasarela y confirma el pago (`pago-web.md` del ERP). La tienda pide el formulario, reenvía la respuesta firmada y muestra el estado: **no recibe webhooks ni guarda datos del pago**, solo cuándo se envió (`pago_enviado_en`).
- `/checkout` paga el pedido reservado y `/checkout/pedido/<número>` muestra el resultado. Con un pago en proceso no se puede cancelar, volver a pagar ni abrir otro pedido (hasta 30 minutos).
- El pago simulado solo aparece fuera de producción y con la llave pública del simulador del ERP (`PASARELA=simulador`).
- e2e del pago aparte (`pnpm test:e2e:pago`): `next dev` contra un ERP falso, porque el build de producción rechaza un ERP por http.
- **Cobro «a revisar» (2026-12-29; `pago-web.md` del ERP, sección 12):** la página del pedido muestra lo que dice el ERP (en proceso, en revisión, devuelto o atendido) y ya no lo deduce por el tiempo. Si la clienta pagó y cerró la página, al volver a `/checkout` ve ese estado y no el botón de pagar. Con el dinero devuelto y la reserva vigente puede pagar de nuevo. **Se publica antes que la API del ERP** que manda el campo `pago` (migración 0062). Probado el 2026-12-29 contra una copia desechable del ERP real (`15c0349`): ver `docs/guias/prueba-conjunta.md`.
- Probado también contra una copia desechable del ERP real (API, worker y base): rechazado y luego aprobado, cobro doble en dos pestañas (el ERP pide la devolución), reserva vencida, y pago tardío con y sin stock.
- **Falta para encender el pedido:** formulario real de Izipay (credenciales de prueba, su script y los permisos de la CSP), texto de `/privacidad` sobre pedidos y pagos, y los ubigeos de provincia en el ERP.

## Cupón y factura contra el ERP real (2026-12-27)

Contra una copia desechable del ERP (API, worker y base), con productos y cupones de prueba:

- Factura con RUC y razón social (serie F004) y boleta (B004): los tres comprobantes pagados cuadran con el total visto en pantalla.
- Cupones de porcentaje, monto fijo con compra mínima y envío gratis: aplicados y consumidos. Inexistente, vencido, solo de tienda, bajo el mínimo y segundo uso con el mismo documento: cada uno muestra su motivo.
- En móvil solo se revisó la pantalla del pedido con envío gratis.
- Corregido: un código mal escrito ocultaba que el cupón anterior seguía aplicado.
- Visto una vez, al arrancar: la API del ERP tardó de 12 a 15 s (un 504) y la tienda mostró «No pudimos revisar tu cupón». No se repitió.
- Sin probar: cupones por categoría o marca, recojo en tienda y formulario real de Izipay.

## W8: «Mis compras» (2026-12-27, **revisión manual**)

- `/cuenta/compras`: la clienta escribe su documento (DNI, carné de extranjería o RUC), recibe un código en el correo que ya tenía en el ERP y ve sus compras de tienda, por mensaje y en la web, con devoluciones y anuladas, 20 por página. Puede quitar el vínculo.
- La tienda no guarda el vínculo, el documento, el código ni las compras: pregunta al ERP en cada visita con el id de la sesión. Pedir y confirmar el código no se reintentan solos.
- Al eliminar la cuenta se quita el vínculo en el ERP. Si el ERP no responde, la cuenta se elimina igual y el vínculo queda suelto (nadie puede usarlo desde la tienda).
- Un documento sin ficha y uno sin correo reciben el mismo mensaje.
- e2e con el ERP falso en `pnpm test:e2e:pago` (`e2e-pago/compras.spec.ts`), con la prueba de que nadie ve compras ajenas.
- `/privacidad` describe el historial (borrador; falta la revisión legal).
- Probado contra una copia desechable del ERP real (API, worker y base): código por correo, DNI y carné de extranjería, 22 compras con anulada y devolución, vínculo que pasa a otra cuenta, 5 intentos, límite por documento, desvincular, y eliminar la cuenta con el ERP encendido y apagado. Sin probar: compras por mensaje o web con datos reales y el correo por Resend.

## W9: puntos (2026-12-27, **revisión manual**)

- `/cuenta/puntos`: saldo, valor y puntos por liberar. Sin vínculo invita a «Mis compras»; sin inscripción (o retirada) muestra los términos que manda el ERP y pide aceptarlos con una casilla sin marcar. Si los términos cambian mientras se leen, los vuelve a mostrar.
- La tienda no guarda el saldo ni la inscripción: pregunta al ERP en cada visita.
- En `/checkout`, con el pedido reservado: elegir cuántos puntos usar, recibir el código por correo, confirmarlo y ver el total que da el ERP, o quitarlos.
- **Canje y pago nunca a la vez.** Desde que se abre el pago (`pago_abierto_en`) los puntos de ese pedido no se cambian, en ninguna pestaña; y mientras corre un cambio de puntos (`canje_turno_hasta`, vence a los 60 segundos) no se abre el pago. Así no se paga un monto viejo. Para cambiar los puntos con el pago abierto se cancela el pedido y se hace otro.
- `pedidos_web` guarda los puntos, el descuento y el total que dijo el ERP solo para mostrarlos al recargar (migración 0014). Se borran cuando la tienda sabe que el pedido se cerró. El monto que se cobra sale siempre del ERP.
- Si se pierde la respuesta al confirmar el código, la tienda suelta los puntos y pide empezar otra vez.
- «Dejar de ver mis compras» quita primero los puntos del pedido; si el pago ya se abrió, pide pagarlo o cancelarlo antes.
- Probado contra una copia desechable del ERP real (API, worker y base), del carrito a la venta: S/ 110.00 que baja a S/ 105.00 con 250 puntos (quedan 250 y gana 95), mínimo, múltiplo, saldo, tope, código errado, quitar, cancelar, otro documento, inscripción por la web, RUC rechazado y desvincular. Sin probar en la tienda: el correo por Resend.
- **Pago tardío con canje (PT-49), probado el 2026-12-28 contra una copia desechable del ERP real** (simulador de pago, vencimiento adelantado en las bases): con los puntos libres, confirma por S/ 105.00; sin stock, cancela, devuelve y suelta los puntos; con los puntos ya usados, el ERP deja el cobro «a revisar» sin venta. Desde la migración 0062 la API también dice que está en revisión.
- **Lo que ve la clienta con un pago sin confirmar** (vale para cualquier pedido, con o sin puntos): si el pago llegó al ERP, se muestra lo que él dice (en proceso, en revisión, devuelto o atendido); si solo se abrió y el pedido venció, no se afirma que no pagó, se le pide no pagar otra vez, y `/checkout` se lo recuerda durante un día. Un segundo pedido ya reservado se muestra aunque el primero siga en proceso. El aviso también puede salir a quien abrió el pago y no pagó: la tienda no puede distinguirlo.
- **Antes de publicar:** los términos del programa están en borrador en el ERP y esperan la revisión de Andrés o de un abogado.

## W10: endurecimiento (2026-12-28, **revisión manual**)

- **Fallos:** el carrito deja de esperar al ERP tras 3 fallas seguidas (30 s); las páginas legales y de ayuda funcionan sin base; tiempos máximos en la base; pruebas con el ERP apagado, colgado o que pierde la respuesta en cada paso. Ver [`guias/fallos-y-carga.md`](guias/fallos-y-carga.md).
- **Carga:** catálogo en memoria ([ADR 0009](adr/0009-catalogo-en-memoria.md)), listados y búsqueda de 24 por página, y topes de consultas al ERP iguales a los suyos. 40 visitas a la vez con 300 productos: 95 % en 0.94 s (local). Pendiente para publicar: repetir en el VPS.
- **Monitoreo:** `/api/salud`, avisos de errores a Sentry (apagados hasta tener la cuenta) y registros del servidor sin datos de las consultas. Ver [`guias/monitoreo.md`](guias/monitoreo.md). Pendiente de Andrés: crear la cuenta de Sentry y elegir el vigilante externo.
- **Prueba conjunta con el ERP real:** caja y web por las mismas unidades, y cada sistema apagado a mitad de una compra: nada se perdió ni se duplicó. Ver [`guias/prueba-conjunta.md`](guias/prueba-conjunta.md). Se repite en el VPS antes de publicar.

## Despliegue (2026-12-29, **revisión manual**)

- **Instalación:** `infra/` trae las imágenes, el Compose de producción (proyecto aparte, mismo VPS que el ERP) y tres usuarios de base: el de la tienda no puede cambiar ni borrar tablas. Ningún servicio publica puertos: se entra por el Caddy del ERP, con el bloque `infra/caddy/tienda.caddy`.
- `bash infra/probar-despliegue.sh` lo levanta con claves al azar, lo comprueba y lo borra (también en la CI). **Nada se probó en un VPS real.**
- **Respaldo:** cada 6 horas, cifrado, a un bucket con bloqueo de 35 días. La prueba restaura en una base limpia y compara: idéntica. La reconciliación corre a las 03:00 con un timer.
- **Guía:** [`guias/despliegue.md`](guias/despliegue.md) y [ADR 0010](adr/0010-despliegue-y-respaldos.md). Falta que el ERP agregue el sitio a su Caddy ([pendientes](pendientes-erp.md)).
- Corregido: los comandos nocturnos guardaban las fotos en el disco aunque se configurara R2; `robots.txt` quedaba fijo al compilar; y HSTS obligaba a todos los subdominios.

## Pendientes de la maqueta

- Número de WhatsApp (el botón es un marcador).
- Fotografía de campaña, de deportes y de productos.
- `/ayuda/envios`, `/ayuda/cambios`, `/ayuda/tallas` y `/terminos-y-condiciones` existen con datos por confirmar; los términos son un borrador y esperan la revisión legal (antes de cobrar).

## Siguiente

1. W6: formulario de Izipay en modo de pruebas, cuando haya credenciales.
2. Texto de `/privacidad` sobre pedidos, pagos y recojo: borrador en el PR #73, sin fusionar hasta que lo apruebe Andrés y lo revise un abogado.
3. Factura en el recojo: espera el cambio del ERP (ver [`pendientes-erp.md`](pendientes-erp.md)).
4. Despliegue: el ERP agrega el sitio de la tienda a su Caddy; luego, repetir en el VPS la prueba de carga y la prueba conjunta.
5. Rendimiento: definir el tope del TBT cuando haya varias corridas de la CI (la primera dio 105–121 ms en todas las páginas; en local la búsqueda tardó más, unos 400 ms, y la CI no lo confirma). Ver [`guias/rendimiento.md`](guias/rendimiento.md).

## Decisiones técnicas tomadas

- **CSP y páginas estáticas (2026-11-28):** nonce en todas las páginas y HTML dinámico con caché de datos; la CDN sirve los recursos estáticos. Probado con un experimento: SRI con páginas estáticas rompe la hidratación. Ver [ADR 0006](adr/0006-csp-con-nonce-y-html-dinamico.md).

## Pendientes en el ERP

La lista completa para llevar a una sesión del ERP está en [`pendientes-erp.md`](pendientes-erp.md): lo que falta para publicar, la factura en la web, el sitio en Caddy, aclaraciones a la spec (lote de eventos, género, ofertas, producto nuevo, deporte, URL de la ficha), configuración compartida y decisiones abiertas.

## Diseño

- Dirección visual aprobada: vitrina con hero a pantalla completa, compra por deporte y tarjetas de producto, con el logo oficial, la trama del isotipo y la paleta de `tokens.css`. Boceto en el artifact «Aspire Shop — portada».
- Falta: fotografía profesional y el logo en SVG. El PDF de marca (416 MB) no se pudo leer; exportar como PNG las páginas de trama y área de seguridad del logo.

## Decisiones de Andrés que bloquean

- Credenciales de prueba de Izipay (la pasarela ya está decidida).
- Correo transaccional con Resend (el dominio `aspire.com.pe` ya está comprado y en Cloudflare).
- Revisión legal de privacidad, términos y condiciones, y términos del programa de puntos.
- Datos de la empresa (`EMPRESA_*`), número de WhatsApp, fotografías y logo en SVG.
- Cuenta de Sentry y vigilante externo.

## Puertas

No se publica ni se cobra dinero real hasta «E3 → publicar» (ver roadmap del ERP).
