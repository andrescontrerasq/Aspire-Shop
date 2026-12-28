# Fallos y carga

Qué pasa cuando algo se cae y cuánto aguanta la tienda (W10). Regla de fondo: ante la duda, se dice «no sabemos» y nunca se invita a pagar otra vez.

## Si el ERP falla

| Paso                           | Qué ve la clienta                                                            | Qué lo protege                                                                                                                   |
| ------------------------------ | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Catálogo, fichas y búsqueda    | Todo igual                                                                   | La copia propia; nunca se consulta al ERP                                                                                        |
| Carrito (cupón y envío)        | «No pudimos revisar tu cupón ahora»                                          | Espera 4 s por consulta. Tras 3 fallas seguidas (sin respuesta o 5xx) deja de llamarlo 30 s y luego prueba con una sola consulta |
| `/checkout`, antes de reservar | «No podemos confirmar tu pedido ahora» y «Volver a intentar»                 | No se reserva sin precio y stock del ERP                                                                                         |
| Reservar                       | «No sabemos si llegó tu pedido. Vuelve a intentarlo: no se creará dos veces» | La misma clave de idempotencia                                                                                                   |
| Abrir el pago o cancelar       | «No pudimos…», y el pedido sigue reservado                                   | Nada cambia hasta que el ERP contesta                                                                                            |
| Pago enviado                   | «No pagues otra vez: vuelve a enviar la confirmación»                        | Se reenvía la misma respuesta firmada                                                                                            |

El corte de 30 s (`src/reconciliacion/cortacircuito.ts`) es **solo del carrito**. Crear pedidos, pagar, cancelar y usar puntos siempre se intentan.

## Si falla la base de la tienda

- Las páginas legales, de ayuda y de tiendas se ven igual, con el menú sin deportes. El formulario del Libro de Reclamaciones se ve, pero no puede guardar.
- Conectarse tarda como mucho 5 s y cada consulta, 10 s. Las migraciones no tienen límite.
- El límite de consulta lo aplica PostgreSQL: si la red se corta con la consulta en curso, no la protege.

## Cómo se prueba

- `e2e-fallos/` (dentro de `pnpm test:e2e:pago`): el ERP falso se apaga, se cuelga o pierde la respuesta.
- `e2e/sin-base.spec.ts` (dentro de `pnpm test:e2e`): un servidor propio con la base en un puerto cerrado.
