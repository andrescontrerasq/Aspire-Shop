# Fallos y carga

Qué pasa cuando algo se cae y cuánto aguanta la tienda (W10). Regla de fondo: ante la duda, se dice «no sabemos» y nunca se invita a pagar otra vez.

## Si el ERP falla

| Paso                           | Qué ve la clienta                                                            | Qué lo protege                                                                                                                   |
| ------------------------------ | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Catálogo, fichas y búsqueda    | Todo igual                                                                   | La copia propia; nunca se consulta al ERP                                                                                        |
| Carrito (cupón y envío)        | «No pudimos revisar tu cupón ahora»                                          | Espera 4 s por consulta. Tras 3 fallas seguidas (sin respuesta o 5xx) deja de llamarlo 30 s y luego prueba con una sola consulta |
| Tiendas para recoger           | «No podemos mostrar las tiendas ahora» y «Volver a intentar»                 | Usa la última copia (10 minutos). Sin copia, tras 3 fallas deja de llamar 30 s                                                   |
| `/checkout`, antes de reservar | «No podemos confirmar tu pedido ahora» y «Volver a intentar»                 | No se reserva sin precio y stock del ERP                                                                                         |
| Reservar                       | «No sabemos si llegó tu pedido. Vuelve a intentarlo: no se creará dos veces» | La misma clave de idempotencia                                                                                                   |
| Abrir el pago o cancelar       | «No pudimos…», y el pedido sigue reservado                                   | Nada cambia hasta que el ERP contesta                                                                                            |
| Pago enviado                   | «No pagues otra vez: vuelve a enviar la confirmación»                        | Se reenvía la misma respuesta firmada                                                                                            |

El corte de 30 s (`src/reconciliacion/cortacircuito.ts`) es del carrito y de la lista de tiendas para recoger. Crear pedidos, pagar, cancelar y usar puntos siempre se intentan.

## Si falla la base de la tienda

- El catálogo, la búsqueda y el carrito se siguen viendo con la última copia en memoria ([ADR 0009](../adr/0009-catalogo-en-memoria.md)). Si el servidor arranca sin base, no hay copia y dan error hasta que vuelva.
- Ingresar, comprar y «Mi cuenta» sí la necesitan.
- Las páginas legales, de ayuda y de tiendas se ven igual; sin copia, con el menú sin deportes. El formulario del Libro de Reclamaciones se ve, pero no puede guardar.
- Conectarse tarda como mucho 5 s y cada consulta, 10 s. Las migraciones no tienen límite.
- El límite de consulta lo aplica PostgreSQL: si la red se corta con la consulta en curso, no la protege.

## Cuánta carga aguanta

Meta: 40 visitas a la vez con 300 productos, y 95 % de las páginas en menos de 1 segundo.

| Medición (2026-12-28, equipo local de 4 núcleos) | 95 %   | Páginas por segundo |
| ------------------------------------------------ | ------ | ------------------- |
| Antes: 120 productos, leyendo la base            | 2.08 s | 36                  |
| Ahora: 300 productos, en memoria                 | 0.94 s | 72                  |

Para repetirla, con la base local encendida y `DATABASE_URL` definida (dura cerca de un minuto, más el build):

```
pnpm medir:carga
```

Crea y usa una base aparte, `<base>_carga`; no toca la tuya. Son visitas sin pausa entre página y página, más duras que 40 personas reales, y el mismo equipo hace de visitante y de servidor. No va en la CI. **Falta repetirla en el VPS antes de publicar.**

### Topes con el ERP

El ERP admite, para toda la tienda, 60 consultas de disponibilidad y 60 de envío por minuto. El carrito usa hasta 30 de cada una y `/checkout` tiene otras 30 aparte: por más visitas que reciba el carrito, comprar sigue funcionando. Pasado el tope, el carrito dice que no pudo revisar el cupón o el envío. Los pagos siguen en 20 por minuto. Si la venta crece, primero se suben en el ERP y luego aquí.

## Cómo se prueba

- `e2e-fallos/` (dentro de `pnpm test:e2e:pago`): el ERP falso se apaga, se cuelga o pierde la respuesta.
- `e2e/sin-base.spec.ts` (dentro de `pnpm test:e2e`): un servidor propio con la base en un puerto cerrado.
