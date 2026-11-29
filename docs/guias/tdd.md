# Guía de TDD

Decisión: [ADR 0001](../adr/0001-tdd-como-metodologia.md).

## El ciclo

1. **Rojo.** Escribe una prueba que describa el comportamiento y mira cómo falla **por la razón correcta** (no por un error de import).
2. **Verde.** Escribe el código mínimo que la pasa. Nada más.
3. **Refactor.** Limpia nombres y duplicación con todo en verde. Corre las pruebas tras cada cambio.
4. Commit pequeño (`test:` y `feat:` pueden ir juntos si son un solo paso lógico).

## Qué tipo de prueba usar

| Tipo        | Herramienta                    | Cuándo                                                 | Ejemplos                                                                          |
| ----------- | ------------------------------ | ------------------------------------------------------ | --------------------------------------------------------------------------------- |
| Unitaria    | Vitest                         | Lógica pura, sin red ni base                           | `dinero`, esquemas Zod, cálculo de totales del carrito, firma HMAC                |
| Integración | Vitest + PostgreSQL de pruebas | Repositorios, migraciones, restricciones, idempotencia | Aplicar un evento repetido o fuera de orden; que un cliente no lea pedidos ajenos |
| e2e         | Playwright                     | Recorridos críticos, pocos                             | Ver catálogo, buscar, agregar al carrito, cabeceras de seguridad                  |

Regla: prueba en el nivel más bajo que detecte el fallo.

## Se prueba primero (críticas)

1. **Dinero:** sumas, redondeo, sin `float`.
2. **Validación Zod:** entradas válidas e inválidas, incluidos casos hostiles (cadenas enormes, tipos erróneos, campos extra).
3. **Eventos del ERP:** firma inválida rechazada; `id` repetido ignorado; `version` menor ignorada; evento con campos de costo rechazado.
4. **Paridad del contrato:** falla si `contratos/` difiere de la copia fuente del ERP.
5. **Autorización:** un cliente no ve ni modifica datos de otro.
6. **Rate limiting:** el límite corta y no revela si la cuenta existe.
7. **Comportamiento con el ERP caído:** catálogo visible, checkout con error claro y sin cobro.

## Reglas

- Un bug se reproduce primero con una prueba de regresión.
- **No se desactiva, salta (`skip`, `only`) ni borra** una prueba para dar algo por terminado. Si falla, se reporta.
- Sin mocks de la base en integración: usa una base real de pruebas, con migraciones aplicadas y datos mínimos por prueba.
- Pruebas deterministas: sin dependencia de la hora real (inyecta un reloj; zona America/Lima), del orden ni de la red.
- Datos de prueba falsos: nunca datos personales reales ni tarjetas.
- Nombres en español y descriptivos: `rechaza un evento con firma inválida`.

## Puerta de terminado

```
pnpm lint && pnpm typecheck && pnpm test
```

En verde antes del PR. La descripción del PR lista qué se corrió y qué no. Cobertura mínima del 80 % en lógica de dominio.

> Los scripts existirán cuando llegue el esqueleto (W2); esta guía define el estándar al que se ajusta.
