# 0002. Stack base de la tienda

**Estado:** Propuesta (2026-11-28) · **Aplica a:** `Aspire-Shop`

## Contexto
`CLAUDE.md` deja el stack «por confirmar al crear el esqueleto». Se necesita un catálogo rápido y bien indexado (SEO), cuentas, carrito y pagos, mantenido por una persona, con seguridad primero.

## Decisión
- **Next.js (App Router) + React**, renderizado en servidor y caché para el catálogo.
- **TypeScript estricto** (`strict`, sin `any` implícito).
- **PostgreSQL + Drizzle ORM** con migraciones versionadas; base propia, nunca la del ERP.
- **Zod** para toda entrada externa (regla 6).
- **Tailwind CSS** con los tokens de marca copiados de `tokens.css` del ERP (no se importa código).
- **Vitest** (unitarias e integración) y **Playwright** (e2e).
- **Sentry** para errores, con datos personales filtrados.
- **pnpm** como gestor de paquetes.
- Las dependencias nuevas se justifican en el PR con la alternativa descartada.
- Versiones exactas se fijan al crear el esqueleto (W2) con `pnpm` y lockfile; esta ADR no las congela.

## Alternativas descartadas
- **Plataforma hecha (Shopify, WooCommerce).** Ya evaluada y descartada en ERP-0019; limita el diseño y los puntos y cobra comisión.
- **SPA pura con API aparte.** Peor SEO y más superficie de ataque para una sola persona.
- **Prisma.** Válido, pero Drizzle da SQL explícito y control de `numeric` y restricciones, que importan aquí.

## Consecuencias
- Coincide con el stack del ERP, lo que reduce el cambio de contexto.
- Cambiar una pieza exige una ADR nueva que reemplace esta.
