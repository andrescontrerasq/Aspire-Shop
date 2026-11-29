# Estado

**Actualizado:** 2026-11-28 · **Etapa:** W0 cerrada en el ERP; esqueleto técnico listo en local. Falta la W1 del ERP (contratos, `outbox`, `apps/api`) para el catálogo real.

## Hecho

- Reglas del proyecto en `CLAUDE.md`; marca resumida en `docs/marca/marca.md`.
- Bases de metodología: guías de TDD, seguridad, flujo y contrato. ADR 0001, 0002, 0004, 0005 y 0006 aceptadas (2026-11-28); la 0003 también (2026-11-28), tras aceptar el ERP la 0019 y la spec `tienda.md` (puerta W0 → W1 cumplida).
- Esqueleto: Next.js 16, TypeScript estricto, Tailwind con tokens de marca, fuentes propias, CSP con nonce y cabeceras de seguridad, entorno validado con Zod, módulo `dinero`, PostgreSQL + Drizzle con registro idempotente de eventos, contrato con prueba de paridad (vacío), robots y sitemap, Vitest, Playwright (escritorio y móvil) y CI.
- Maqueta de la portada (PR #3): cabecera con menú plegable en móvil, hero, compra por deporte, lo más buscado, banner de WhatsApp y pie con Libro de Reclamaciones. Datos de ejemplo en `src/portada/ejemplo.ts`, sin precios («Precio por confirmar»), marcadores visibles en vez de fotos.

## Pendientes de la maqueta

- Número de WhatsApp (el botón es un marcador).
- Fotografía de campaña, de deportes y de productos.
- Rutas enlazadas (deportes, búsqueda, cuenta, carrito, ayuda, privacidad, Libro de Reclamaciones): dan 404 hasta su etapa y van con `prefetch={false}`.

## Siguiente

1. Receptor de eventos del ERP (`POST /api/eventos`): firma, ventana de 5 minutos, idempotencia por `id` y `version` (spec, secciones 4.2 a 4.4). El contenido de cada tipo espera a `packages/contratos` (W1a, en el ERP).
2. W2 (catálogo, cuando el ERP entregue la W1): caché de datos con invalidación por eventos del ERP (ADR 0006). Con ella: medir cobertura (ADR 0001) y presupuesto de rendimiento en la CI (ADR 0002).

## Decisiones técnicas tomadas

- **CSP y páginas estáticas (2026-11-28):** nonce en todas las páginas y HTML dinámico con caché de datos; la CDN sirve los recursos estáticos. Probado con un experimento: SRI con páginas estáticas rompe la hidratación. Ver [ADR 0006](adr/0006-csp-con-nonce-y-html-dinamico.md).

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
