# 0003. Frontera con el ERP: eventos firmados, API y paridad del contrato

**Estado:** Aceptada (2026-11-28) · **Aplica a:** `Aspire-Shop`
**Depende de:** ERP-0019 «Tienda virtual independiente», **Aceptada** el 2026-11-28 junto con la spec `docs/modulos/tienda.md` (puerta W0 → W1). Si la 0019 cambia, esta se revisa.

## Contexto

La tienda recibe tráfico anónimo, cuentas y pagos; el ERP maneja costos, caja y el POS. Un fallo de la web no debe tocar al ERP. El ERP es la fuente de verdad de productos, precios, stock, clientes y puntos.

## Decisión

Resume, desde el lado de la tienda, lo propuesto en ERP-0019:

- **Base propia.** La tienda nunca accede a la base del ERP ni importa su código.
- **ERP → tienda, eventos firmados.** Se verifica la firma antes de procesar y se procesa de forma **idempotente** por `id` y `version` (se ignoran repetidos y fuera de orden). La tienda guarda una copia de lectura del catálogo.
- **Tienda → ERP, API.** Disponibilidad al pagar, pedidos con clave de idempotencia, puntos y compras del cliente. Credencial de servicio solo por variable de entorno, rotable.
- **El ERP manda.** La tienda muestra precios y stock de su copia; el ERP los confirma y reserva al comprar. Si difieren, gana el ERP y se avisa al cliente.
- **Contrato copiado, no editado.** Los esquemas Zod de `packages/contratos` del ERP se copian a `contratos/` y una prueba falla si difieren de la fuente.
- **Costos y márgenes no existen aquí.** Si llegan en un dato, es un error del contrato: se rechaza, se registra sin el valor y se reporta.
- **Reconciliación nocturna** con el ERP de catálogo, precios y disponibilidad (W3).
- **Tolerancia a fallos:** con el ERP apagado la web sigue mostrando el catálogo; el checkout falla con un mensaje claro, sin cobrar.

## Alternativas descartadas

Las de ERP-0019 (monorepo con base compartida, API general, plataforma hecha, repo paraguas).

## Consecuencias

- Pruebas obligatorias: firma inválida rechazada, evento repetido y fuera de orden ignorado, contrato en paridad, ausencia de campos de costo.
- El formato de eventos (secciones 4.2 a 4.4), la API (sección 5) y la seguridad de la frontera (sección 11) están en la spec `docs/modulos/tienda.md` del ERP. Los esquemas de cada tipo de evento y de pedido llegan con la W1a (`packages/contratos`). Ver [`../guias/contrato-con-el-erp.md`](../guias/contrato-con-el-erp.md).
