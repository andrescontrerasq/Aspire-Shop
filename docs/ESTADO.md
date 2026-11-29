# Estado

**Actualizado:** 2026-11-28 · **Etapa:** W0 (diseño) con el esqueleto técnico listo en local.

## Hecho

- Reglas del proyecto en `CLAUDE.md`; marca resumida en `docs/marca/marca.md`.
- Bases de metodología: ADR 0001 a 0005 (Propuesta), guías de TDD, seguridad, flujo y contrato.
- Esqueleto: Next.js 16, TypeScript estricto, Tailwind con tokens de marca, fuentes propias, CSP con nonce y cabeceras de seguridad, entorno validado con Zod, módulo `dinero`, PostgreSQL + Drizzle con registro idempotente de eventos, contrato con prueba de paridad (vacío), robots y sitemap, Vitest, Playwright (escritorio y móvil) y CI.

## Siguiente

1. Que Andrés revise y acepte las ADR 0001 a 0005.
2. En el ERP: spec `docs/modulos/tienda.md` y aceptar la ADR 0019 (puerta W0 → W1).
3. Decidir la CSP del catálogo (ver abajo) antes de la W2.

## Decisión técnica pendiente: CSP y páginas estáticas

La CSP con nonce (ADR 0004) obliga a renderizar cada página por solicitud: el nonce cambia siempre. La ADR 0002 quiere el catálogo estático por CDN. Opciones para una ADR antes de la W2:

- **CSP por hash de los scripts (SRI) en las páginas estáticas** y nonce en carrito, cuenta y checkout.
- **Todo dinámico con caché de datos**: más simple, más carga de servidor.

Hoy todo es dinámico (lo más seguro); la portada es liviana.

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
