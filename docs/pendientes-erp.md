# Pendientes en el ERP (para una sesión del ERP)

**Actualizado:** 2026-11-29. Desde `Aspire-Shop` el ERP es solo de lectura: nada de esto se hace aquí. Es la lista para llevar a una sesión de `Aspire-ERP`. Fuente: spec `docs/modulos/tienda.md` (aprobada 2026-11-28), ADR 0019 y roadmap de la tienda.

## 1. Entregas que la tienda espera (spec, sección 3)

| Entrega                             | Qué es                                                                                                                                                          | Qué desbloquea en la tienda                                                                                                                                                       |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **W1a** `packages/contratos`        | Esquemas Zod de las secciones 4 y 5, con la prueba de «sin costos» (sección 7).                                                                                 | `pnpm contrato:sincronizar` copia los esquemas; después se escribe aquí la parte que interpreta `datos` de cada tipo de evento. Hoy `datos` solo se exige como objeto sin costos. |
| **W1b** `outbox` y publicador       | Migración de `outbox`, evento escrito en la misma transacción que el cambio, tarea del worker con firma y reintentos, `version` de una secuencia de PostgreSQL. | Eventos reales hacia `POST /api/eventos` (el receptor ya está listo).                                                                                                             |
| **W1c** `apps/api` (Hono, aprobado) | Token de servicio, `POST /v1/disponibilidad`, `GET /v1/catalogo/instantanea`, `GET /v1/fotos/{id}`.                                                             | Disponibilidad en el carrito, fotos y reconciliación.                                                                                                                             |
| **Fotos**                           | Foto principal por producto y color en almacenamiento de archivos (sección 4.7); `producto_foto`.                                                               | La ficha y las tarjetas hoy muestran marcadores.                                                                                                                                  |
| **Casilla «Publicar en la web»**    | `producto.publicado_web`, desmarcada por defecto.                                                                                                               | Qué productos llegan a la tienda.                                                                                                                                                 |
| **W3**                              | La tienda informa su reconciliación con `POST /v1/reconciliacion`; avisos en el encabezado del ERP y correo.                                                    | Alertas de eventos `fallido`, `422` y reconciliación que no corrió.                                                                                                               |
| **W5**                              | `POST /v1/pedidos` y `/cancelar`, `pedido_web`, cupones, envío, `reserva_stock` con `origen = 'pedido_web'`.                                                    | Carrito y pedido.                                                                                                                                                                 |
| **Dependencias**                    | E5 (clientes por documento), E5b (reserva de stock), E1 y E3 (comprobantes y VPS), E7 (puntos).                                                                 | Cuentas, pedido, publicar y puntos.                                                                                                                                               |

## 2. Aclaraciones o cambios que la tienda necesita en la spec

Los encontró el trabajo de la tienda; la spec los menciona sin cerrarlos.

1. **Formato del lote de eventos.** La sección 4.5 dice «hasta 100 por envío» a `POST /api/eventos`, pero solo define el sobre de **un** evento. El receptor acepta un sobre por solicitud. Sugerencia: arreglo de sobres, una sola firma sobre el cuerpo y una respuesta por evento.
2. **Género.** El menú tiene Mujer y Hombre; el evento `producto` no trae género. Falta el campo (o decidir que no se filtra por género).
3. **Ofertas y precio anterior.** Hay «Ofertas» y una etiqueta «Oferta» en las tarjetas; el evento `precio` solo trae el precio vigente. Falta el precio anterior o una marca de oferta, y decidir si «Oferta» es un cupón, una liquidación o un precio rebajado.
4. **Producto nuevo.** La etiqueta «Nuevo» necesita una fecha de alta o de publicación en el evento `producto`.
5. **Deporte.** La tienda se navega por deporte (Running, Fútbol, Training, Vóley). La spec trae subcategoría, marca y grupo de tallas, pero no «deporte». Decidir si el deporte es una categoría del ERP o un dato nuevo.
6. **Dirección de la ficha (URL).** La ficha usa el código del producto (`/producto/<código>`). La spec no define un `slug`. Decidir si basta el código o se agrega un nombre amigable para SEO.
7. **Códigos de SKU.** Confirmar que el código del producto y del SKU son estables (no cambian al editar), porque van en la URL y en el carrito.

Ya resueltos en la spec (secciones 9 y 10, decididos 2026-11-28), solo falta construirlos en la W5: **cupones y descuentos** y **costo de envío**.

## 3. Configuración compartida entre los dos

- **Secreto de firma de eventos:** un secreto compartido (mínimo 32 caracteres) distinto del token de la API. La tienda lo lee de `EVENTOS_SECRETO_ACTUAL` y acepta `EVENTOS_SECRETO_ANTERIOR` durante la rotación. El ERP firma con `Aspire-Firma: t=<segundos>,v1=<hex>` (HMAC-SHA256 de `t + "." + cuerpo`).
- **Dirección del receptor:** `POST <SITE_URL>/api/eventos`. Hasta publicar, solo local.
- **Token de servicio** de la API (hash en el ERP, `Authorization: Bearer` en la tienda), con rotación de dos tokens.
- **Límite de búsquedas por IP:** la tienda toma la IP del visitante de `x-forwarded-for`, contando desde la derecha (`PROXIES_CONFIABLES`, 1 con solo Caddy; 2 si hay un CDN delante de Caddy). Caddy debe **sobrescribir** esa cabecera con la IP real que ve (y el CDN, la suya) en vez de conservar la que manda el cliente; si no, el límite se puede esquivar. Revisarlo al desplegar. Los límites se ajustan con `BUSQUEDA_LIMITE_POR_MINUTO` y `BUSQUEDA_LIMITE_GLOBAL_POR_MINUTO`.
- **Al publicar:** restringir en Caddy la entrada a `/api/eventos` a la IP del ERP, y la API del ERP a la red de la tienda.

## 4. Decisiones de Andrés que siguen abiertas

- **Pasarela de pago** (tarjeta, Yape, Plin): antes de la W6.
- **Dominio y correo transaccional:** antes de la W2 publicada.
- **Número de WhatsApp** de la tienda: los botones son marcadores.
- **Fotografía profesional** y **logo en SVG**: la maqueta usa marcadores.
- **Preguntas de puntos:** antes de la E7.
- **Pedidos por mensaje (E5b):** cuántas personas atienden y cuántos pedidos por semana.
