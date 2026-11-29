# 0005. Dinero decimal y validación con Zod en toda entrada externa

**Estado:** Propuesta (2026-11-28) · **Aplica a:** `Aspire-Shop`

## Contexto

La moneda es PEN (S/). `float` produce errores de redondeo. Los datos externos (formularios, URL, webhooks, eventos del ERP, respuestas de la pasarela) no son confiables hasta validarse.

## Decisión

- **Base:** `numeric(14,2)` para todo importe. Nunca `float` ni `real`.
- **Código:** aritmética decimal detrás de un único módulo `dinero`; los importes viajan como **texto** (`"129.90"`), nunca como `number`. La biblioteca decimal se elige y justifica al crear el esqueleto (ERP-0004 usa `decimal.js`; se prefiere la misma por coherencia).
- **Redondeo** a 2 decimales con una regla única y probada (a la mitad hacia arriba). IGV y totales los confirma el ERP; la tienda solo muestra.
- **Zod en todo límite:** cada formulario, parámetro de URL, cuerpo de webhook, evento del ERP y respuesta de la pasarela pasa por un esquema antes de usarse. Las entradas sin esquema no se aceptan en revisión.
- Los esquemas viven junto a su módulo; los del contrato con el ERP, en `contratos/` (ver 0003).

## Alternativas descartadas

- **Enteros en céntimos.** Válido, pero el contrato del ERP usa decimales como texto; evita conversiones.
- **`number` con redondeo manual.** Fuente conocida de errores.

## Consecuencias

- Pruebas de propiedades sobre `dinero` (suma, resta, redondeo, sin pérdida) escritas antes que el módulo.
- Una regla de lint o prueba busca `parseFloat`, `Number(` y `float` sobre importes.
