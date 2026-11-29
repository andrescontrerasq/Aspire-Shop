# 0005. Dinero decimal y validación con Zod en toda entrada externa

**Estado:** Aceptada (2026-11-28) · **Aplica a:** `Aspire-Shop`

## Contexto

La moneda es PEN (S/). `float` produce errores de redondeo. Los datos externos (formularios, URL, webhooks, eventos del ERP, respuestas de la pasarela) no son confiables hasta validarse.

## Decisión

- **Base:** `numeric(14,2)` para todo importe. Nunca `float` ni `real`.
- **Código:** aritmética decimal detrás de un único módulo `dinero`; los importes viajan como **texto** (`"129.90"`), nunca como `number`. La biblioteca es `decimal.js`, la misma del ERP (ERP-0004), con una instancia propia en `src/dinero/dinero.ts`.
- **Redondeo** a 2 decimales con una regla única y probada (a la mitad hacia arriba). IGV y totales los confirma el ERP; la tienda solo muestra.
- **Zod en todo límite:** cada formulario, parámetro de URL, cuerpo de webhook, evento del ERP y respuesta de la pasarela pasa por un esquema antes de usarse. Las entradas sin esquema no se aceptan en revisión.
- Los esquemas viven junto a su módulo; los del contrato con el ERP, en `contratos/` (ver 0003).

## Alternativas descartadas

- **Enteros en céntimos.** Válido, pero el contrato del ERP usa decimales como texto; evita conversiones.
- **`number` con redondeo manual.** Fuente conocida de errores.

## Consecuencias

- Pruebas de `dinero` (suma, resta, multiplicación, redondeo, formato y validación) escritas antes que el módulo. Pruebas basadas en propiedades (`fast-check`) quedan como mejora futura: requieren una dependencia nueva justificada en su PR.
- Una regla de lint prohíbe `parseFloat` y `Number.parseFloat` (`eslint.config.mjs`).
