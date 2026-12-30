# Contrato con el ERP

Decisión: [ADR 0003](../adr/0003-frontera-con-el-erp.md), que depende de ERP-0019 (**Aceptada**).

> **Fuente:** `../Aspire-ERP/docs/modulos/tienda.md` (aprobada 2026-11-28): secciones 4 (eventos), 5 (API), 7 (sin costos), 8 (reconciliación) y 11 (seguridad). Esta guía resume; si difiere, manda la spec. Los esquemas de cada tipo llegan con `packages/contratos` (W1a) y no se escriben a mano aquí.

## Flujos (según ERP-0019)

```
ERP ──evento firmado (outbox → worker)──► Tienda   catálogo, modelos, tallas, precios, disponibilidad
Tienda ──API (apps/api)──────────────────► ERP     disponibilidad al pagar, pedidos (idempotentes), puntos, compras
```

El ERP manda: la tienda no decide precio ni stock; el ERP los confirma y reserva con vencimiento al comprar.

## Reglas que ya están claras

- Cada evento trae `id` y `version`: se ignoran repetidos y fuera de orden.
- Firma verificada antes de procesar. Credencial de servicio solo en variables de entorno, rotable.
- Los pedidos llevan clave de idempotencia; un reintento no duplica.
- Cliente único por documento (DNI o RUC); lo resuelve el ERP.
- Costos y márgenes jamás aparecen; si llegan, es error del contrato.
- Reconciliación nocturna de catálogo, precios y disponibilidad (W3): `pnpm reconciliar`, ver [reconciliacion.md](reconciliacion.md).

## Paridad del contrato

- Fuente: `packages/contratos` del ERP (esquemas Zod). No se editan aquí.
- Copia: `contratos/` en este repo.
- Prueba: falla si la copia difiere de la fuente (se define el mecanismo exacto al crear el esqueleto; debe comparar contenido, no solo nombres).

## Ya cerrado en la spec

- Tipos de evento: `categoria`, `marca`, `producto`, `precio`, `disponibilidad`, `tarifa_envio`, `cliente_anonimizado` y `pedido_anonimizado`. Cada uno lleva el estado completo.
- Sobre: `id` (uuid), `tipo`, `entidad_id`, `version` (texto, creciente), `ocurrido_en`, `esquema`, `datos`.
- Firma: HMAC-SHA256, cabecera `Aspire-Firma: t=<unix>,v1=<hex>` sobre `t + "." + cuerpo crudo`; ventana de 5 minutos; dos secretos a la vez para rotar.
- Tienda: `id` repetido responde `200`; `version` menor o igual a la última de (`tipo`, `entidad_id`) se ignora; esquema inválido responde `422` y se registra.
- API: `POST /v1/disponibilidad`, `POST /v1/pedidos` (cabecera `Idempotency-Key`; `409 precio_cambio`, `sin_stock`, `sin_almacen_unico`) y `POST /v1/pedidos/{id}/cancelar`.

## Pendiente (del ERP)

- [ ] W1a: `packages/contratos` con los esquemas Zod; copiarlos a `contratos/` y activar la prueba de paridad.
- [ ] W1c: framework de `apps/api` (propuesta: Hono) y token de servicio.
- [ ] Pasarela de pago (antes de W6).
