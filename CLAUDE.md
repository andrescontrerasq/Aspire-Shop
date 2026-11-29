# Aspire Shop

Tienda virtual de una empresa familiar de artículos deportivos en Lima, Perú. Interfaz en español (Perú), moneda PEN (S/), zona horaria America/Lima.

**Es independiente del ERP** (repo `Aspire-ERP`, carpeta hermana). Las decisiones, la spec y el roadmap viven allá:

- `../Aspire-ERP/docs/roadmap-tienda.md` — etapas y puertas de control. **Léelo al iniciar.**
- `../Aspire-ERP/docs/adr/0019-tienda-virtual-independiente.md` — la arquitectura.
- `../Aspire-ERP/docs/modulos/tienda.md` — la spec (si aún no existe, dilo; no inventes su contenido).
- `../Aspire-ERP/docs/marca/marca.md` — marca, colores y tono.

**Desde esta carpeta, `Aspire-ERP` es solo de lectura.** No se crea, edita ni borra nada allá (ni docs, ni código, ni contratos). Lo que haya que cambiar en el ERP se anota como pendiente aquí y se hace en una sesión del ERP.

Si una carpeta de `Aspire-ERP` no está disponible en la sesión, pide acceso a ella; no adivines.

## Reglas de oro

1. **Nunca accede a la base del ERP ni importa su código.** La tienda tiene su propia base de datos. Con el ERP solo habla por su API y por eventos firmados.
2. **El ERP manda:** la tienda nunca decide un precio ni un stock. Los muestra desde su copia y el ERP los confirma y reserva al comprar.
3. **Los esquemas del contrato** (eventos y pedidos) vienen de `packages/contratos` del ERP. Se copian aquí y una prueba falla si difieren. No se editan a mano.
4. **Costos y márgenes no existen en esta app.** Si aparecen en un dato recibido, es un error del contrato: repórtalo.
5. **Dinero nunca en `float`.** `numeric(14,2)` en la base y aritmética decimal en el código.
6. **Toda entrada externa se valida con Zod** (formularios, parámetros de URL, webhooks, eventos del ERP, respuestas de la pasarela).
7. **Eventos y webhooks:** verificar la firma y procesar de forma idempotente (`id` y `version`).
8. **Nunca se edita una migración ya aplicada.** Siempre una nueva.

## Seguridad

- Secretos solo en variables de entorno; `.env*` en `.gitignore`; `.env.example` sin valores reales. No leas ni modifiques `.env` reales.
- Nunca almacenar datos de tarjeta: usar los campos alojados de la pasarela.
- Datos personales según la Ley 29733: solo lo necesario, con consentimiento explícito.
- Rate limiting en login, checkout y búsqueda. Cabeceras: CSP, HSTS, X-Frame-Options, Referrer-Policy. Cookies `HttpOnly`, `Secure`, `SameSite`.
- Nada de secretos, tokens, contraseñas ni datos personales en logs.
- Todo cambio que toque pagos, cuentas de clientes, datos personales o la comunicación con el ERP se señala para **revisión manual** en el PR.

## Forma de trabajar

- Tarea no trivial: primero un plan, y espera aprobación. Si una instrucción contradice estas reglas o la spec, avisa antes de proceder.
- Una funcionalidad por rama (`feat/<tema>-<descripcion>`). Commits pequeños, Conventional Commits en español.
- Antes de dar algo por terminado: lint, typecheck y pruebas en verde. Si algo falla, repórtalo; no lo ocultes ni desactives la prueba.
- No agregues dependencias sin justificar por qué y qué alternativa descartaste.
- Nombres del dominio en español y consistentes: pedido, carrito, cliente, producto, variante (SKU).
- Descripción del PR: resumen, decisiones, **Revisión manual** y **Pruebas** (qué se corrió y qué no).
- No se publica ni se cobra dinero real hasta que el ERP esté en el VPS y estable (puerta «E3 → publicar» del roadmap).

## Stack (por confirmar al crear el esqueleto; no cambiar sin aprobación)

Next.js (App Router) + React, TypeScript estricto, PostgreSQL + Drizzle, Zod, Tailwind CSS, Vitest, Playwright, Sentry. Los tokens de marca se copian de `tokens.css` del ERP (no se importa código del ERP). Gestor de paquetes: pnpm.

## Fase actual

Pendiente de la **W0** (spec y ADR 0019 en el ERP). Esta carpeta aún no tiene código: el esqueleto llega con la W2 de `roadmap-tienda.md`.
