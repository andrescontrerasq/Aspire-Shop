# 0001. TDD como metodología obligatoria

**Estado:** Aceptada (2026-11-28) · **Aplica a:** `Aspire-Shop`

## Contexto

La tienda maneja pagos, datos personales (Ley 29733) y una copia de precios y stock que el ERP manda. Un error silencioso cuesta dinero o expone datos. La mantiene una sola persona, así que las pruebas son la red de seguridad y la documentación viva del comportamiento.

## Decisión

- **Rojo, verde, refactor.** Toda funcionalidad y todo bug empiezan con una prueba que falla; después el código mínimo que la pasa; después se limpia con las pruebas en verde.
- **Un bug se corrige primero con una prueba de regresión** que lo reproduce.
- **Pirámide de pruebas:** muchas unitarias (Vitest) sobre lógica pura; integración (Vitest + base PostgreSQL real de pruebas) sobre repositorios, eventos y reglas; pocas e2e (Playwright) sobre los recorridos críticos.
- **Pruebas obligatorias de contrato y seguridad:** paridad del contrato con el ERP, firma e idempotencia de eventos, que ningún dato recibido o enviado traiga costos o márgenes, y que nadie vea datos ajenos.
- **Nunca se desactiva, salta ni borra una prueba para dar algo por terminado.** Si falla, se reporta.
- **Puerta de terminado:** lint, typecheck y pruebas en verde. Cobertura mínima del 80 % en lógica de dominio; no es un fin en sí, no sustituye casos que importan. **Se mide desde la W2:** hoy no hay medición de cobertura; agregarla (`@vitest/coverage-v8`) es una dependencia nueva que se justifica en su PR.
- Guía práctica: [`../guias/tdd.md`](../guias/tdd.md).

## Alternativas descartadas

- **Pruebas después del código.** Salen sesgadas hacia lo ya escrito y se omiten bajo presión.
- **Solo e2e.** Lentas, frágiles y no localizan el fallo.
- **Mocks de la base en todo.** Esconden fallos de SQL, restricciones y concurrencia; se usa base real para integración.

## Consecuencias

- Más tiempo al inicio de cada funcionalidad, menos al depurar.
- El CI debe poder levantar PostgreSQL de pruebas.
- Cada PR describe qué pruebas se corrieron y cuáles no.
