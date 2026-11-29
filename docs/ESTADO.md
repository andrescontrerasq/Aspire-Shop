# Estado

**Actualizado:** 2026-11-28 · **Etapa:** W0 (diseño). Sin código todavía.

## Hecho
- Reglas del proyecto en `CLAUDE.md`; marca resumida en `docs/marca/marca.md`.
- Bases de metodología: ADR 0001 a 0005 (Propuesta), guías de TDD, seguridad, flujo y contrato.

## Siguiente
1. Que Andrés revise y acepte las ADR 0001 a 0005.
2. En el ERP: spec `docs/modulos/tienda.md` y aceptar la ADR 0019 (puerta W0 → W1).
3. W2: esqueleto (Next.js, TypeScript estricto, Vitest, Playwright, Drizzle, tokens de marca) empezando por una prueba en rojo.

## Pendientes para la spec del ERP (no se editan desde aquí)
- **Cupones y descuentos:** quién los crea, topes y cómo los confirma el ERP al pagar.
- **Costo de envío:** por distrito o provincia, gratis desde cierto monto, recojo en tienda.

## Diseño
- Dirección visual aprobada: vitrina con hero a pantalla completa, compra por deporte y tarjetas de producto, con el logo oficial, la trama del isotipo y la paleta de `tokens.css`. Boceto en el artifact «Aspire Shop — portada».
- Falta: fotografía profesional y el logo en SVG. El PDF de marca (416 MB) no se pudo leer; exportar como PNG las páginas de trama y área de seguridad del logo.

## Decisiones de Andrés que bloquean
- Pasarela de pago (antes de W6).
- Framework de `apps/api` del ERP (antes de W1).
- Dominio y correo transaccional (antes de W2).
- Preguntas de puntos (antes de E7) y pedidos por mensaje (antes de la spec de E5b).

## Puertas
No se publica ni se cobra dinero real hasta «E3 → publicar» (ver roadmap del ERP).
