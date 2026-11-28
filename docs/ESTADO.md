# Estado

**Actualizado:** 2026-11-28 · **Etapa:** W0 (diseño). Sin código todavía.

## Hecho
- Reglas del proyecto en `CLAUDE.md`; marca resumida en `docs/marca/marca.md`.
- Bases de metodología: ADR 0001 a 0005 (Propuesta), guías de TDD, seguridad, flujo y contrato.

## Siguiente
1. Que Andrés revise y acepte las ADR 0001 a 0005.
2. En el ERP: spec `docs/modulos/tienda.md` y aceptar la ADR 0019 (puerta W0 → W1).
3. W2: esqueleto (Next.js, TypeScript estricto, Vitest, Playwright, Drizzle, tokens de marca) empezando por una prueba en rojo.

## Decisiones de Andrés que bloquean
- Pasarela de pago (antes de W6).
- Framework de `apps/api` del ERP (antes de W1).
- Dominio y correo transaccional (antes de W2).
- Preguntas de puntos (antes de E7) y pedidos por mensaje (antes de la spec de E5b).

## Puertas
No se publica ni se cobra dinero real hasta «E3 → publicar» (ver roadmap del ERP).
