# Contrato con el ERP

Decisión: [ADR 0003](../adr/0003-frontera-con-el-erp.md), que depende de ERP-0019 (**Propuesta**).

> **Estado:** la spec `../Aspire-ERP/docs/modulos/tienda.md` **no existe todavía**. Esta guía recoge solo lo que dicen la ADR 0019 y el roadmap; lo demás figura como pendiente. No se inventan campos.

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
- Reconciliación nocturna de catálogo, precios y disponibilidad (W3).

## Paridad del contrato

- Fuente: `packages/contratos` del ERP (esquemas Zod). No se editan aquí.
- Copia: `contratos/` en este repo.
- Prueba: falla si la copia difiere de la fuente (se define el mecanismo exacto al crear el esqueleto; debe comparar contenido, no solo nombres).

## Pendiente de cerrar (puerta W0 → W1)

- [ ] Spec `tienda.md` aprobada y ADR 0019 aceptada.
- [ ] Lista de tipos de evento y sus campos.
- [ ] Formato de firma (algoritmo, cabecera, ventana de tiempo) y de la clave de idempotencia.
- [ ] Forma del pedido y de las respuestas de disponibilidad.
- [ ] Códigos de error y política de reintentos.
- [ ] Decisión del framework de `apps/api` (propuesta: Hono) en el ERP.
