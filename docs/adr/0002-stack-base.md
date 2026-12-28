# 0002. Stack base de la tienda

**Estado:** Aceptada (2026-11-28) · **Aplica a:** `Aspire-Shop`

## Contexto

`CLAUDE.md` deja el stack «por confirmar al crear el esqueleto». Se necesita una tienda visualmente atractiva (referencias: Mizuno, Nike, Adidas), rápida en celular, bien indexada (SEO), con cuentas, carrito y pagos, mantenida por una persona y con seguridad primero.

Por ERP-0019 el **motor de comercio es el ERP** (productos, precios, stock, clientes, puntos, pedidos y comprobantes SUNAT). La tienda es una **vitrina a medida** (arquitectura _headless_) más una capa delgada propia: carrito, checkout, cuentas y pago.

## Decisión

### Base

| Capa          | Elección                                               | Versión inicial |
| ------------- | ------------------------------------------------------ | --------------- |
| Framework     | Next.js (App Router) + React                           | 16 · 19         |
| Lenguaje      | TypeScript estricto                                    | ~6.0            |
| Datos propios | PostgreSQL + Drizzle ORM, migraciones versionadas      | Drizzle 0.45    |
| Validación    | Zod                                                    | 4               |
| Dinero        | `decimal.js` detrás de un módulo `dinero` (ADR 0005)   | 10              |
| Estilos       | Tailwind CSS + tokens copiados de `tokens.css` del ERP | 4               |
| Pruebas       | Vitest y Playwright (ADR 0001)                         | 5 · 1.65        |
| Calidad       | ESLint + Prettier                                      | 9 · 3           |
| Paquetes      | pnpm con catálogo de versiones y lockfile              | 12              |
| CI            | GitHub Actions: lint, typecheck, pruebas, `pnpm audit` | —               |

Las versiones siguen el catálogo del ERP para no desalinear; el lockfile las fija.

### Diseño y rendimiento

- **Componentes propios** (botón, tarjeta de producto, mosaico de deporte, etiqueta) sobre los tokens de marca. Sin librería de UI.
- **`next/font`**: Montserrat y Ubuntu servidas desde el propio dominio (sin llamadas a Google, CSP limpia).
- **`next/image`** para fotos de producto en tamaño y formato óptimos.
- **Server Components por defecto**; JavaScript en el navegador solo para lo interactivo (talla, carrito, filtros).
- Animaciones con CSS respetando `prefers-reduced-motion`.
- **Presupuesto de rendimiento** (Core Web Vitals) vigilado en la CI desde el 2026-12-28 con Playwright; páginas, topes y límites en [`../guias/rendimiento.md`](../guias/rendimiento.md). Se descartó Lighthouse: unos 20 MB más de dependencias y un puntaje que varía entre corridas. El peso de las fotos se mide a fondo en la W10.

### Escalabilidad

- HTML renderizado por solicitud (necesario para la CSP con nonce, ver [0006](0006-csp-con-nonce-y-html-dinamico.md)) con **caché de datos** del catálogo invalidada por _cache tags_ cuando llega un evento del ERP. La **CDN sirve los recursos estáticos** (JS, CSS, fuentes, imágenes). El catálogo sigue visible con el ERP caído.
- Carrito, cuentas y checkout en contenedores; se agregan réplicas o se mueve la web a otro servidor sin cambiar código (ERP-0019).
- PostgreSQL con _pooling_; réplica de lectura si hace falta.
- Búsqueda en PostgreSQL (`pg_trgm`) al inicio; Meilisearch con su propia ADR si el catálogo lo pide.

### SEO

- HTML renderizado en servidor; `metadata` por página (título, descripción, canonical, Open Graph).
- `sitemap.xml` y `robots.txt` generados; URLs limpias por deporte y producto; `lang="es-PE"`.
- Datos estructurados schema.org: `Product`, `Offer`, `BreadcrumbList`, y `SportingGoodsStore` por tienda física.
- Filtros con `noindex`/canonical para evitar duplicados; agotado mantiene la página; descontinuado redirige 301.
- _Feed_ para Google Merchant Center (W2 en adelante).

### Piezas que llegan después, cada una con su ADR

Correo transaccional (Resend o SES), Sentry, CDN (Cloudflare), cuentas (Better Auth, como el ERP), rate limiting (PostgreSQL al inicio), pasarela de pago peruana (decisión de Andrés antes de W6).

### Reglas

- Las dependencias nuevas se justifican en el PR con la alternativa descartada.

## Alternativas descartadas

- **Shopify (también Hydrogen headless) y WooCommerce.** Descartadas en ERP-0019: mensualidad y comisiones, datos fuera de casa, sin SUNAT ni puntos unificados, y el stock quedaría duplicado frente al ERP.
- **Motor de comercio headless (Medusa.js, Vendure, Saleor).** Traen su propio catálogo, precios, stock y clientes: serían una segunda fuente de verdad frente al ERP y un servidor más que mantener. **Medusa queda como camino de retirada** si el ERP no puede llevar promociones o checkout.
- **Astro.** Excelente para contenido, pero el checkout, las cuentas y los filtros piden más interacción.
- **Vue / Nuxt.** Válido, pero el ERP es React: dos tecnologías para una persona.
- **SPA pura con API aparte.** Peor SEO y más superficie de ataque.
- **Prisma.** Drizzle da SQL explícito y control de `numeric` y restricciones.
- **Librería de UI (MUI, Chakra).** Pelea con la marca y suma peso.

## Consecuencias

- Coincide con el stack del ERP: menos cambio de contexto.
- Lo que Shopify daba hecho (correos, cupones, envío, reseñas) se construye o decide en su etapa; cupones y costo de envío deben definirse en la spec del ERP.
- El riesgo principal de React (demasiado JavaScript) se controla con Server Components y el presupuesto de rendimiento.
- Cambiar una pieza exige una ADR nueva que reemplace esta.
