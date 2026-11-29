# 0004. Seguridad base: CSP, cookies, límites, secretos y logs

**Estado:** Propuesta (2026-11-28) · **Aplica a:** `Aspire-Shop`

## Contexto

La tienda es pública, guarda datos personales (Ley 29733) y cobra. La seguridad se diseña desde el inicio, no se agrega al final. Esta ADR fija el mínimo que todo código debe cumplir.

## Decisión

- **Cabeceras:** CSP con nonce por solicitud, HSTS, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` restrictiva y `X-Content-Type-Options: nosniff`.
- **Cookies** `HttpOnly`, `Secure`, `SameSite` (Lax o Strict según el flujo). Sesiones en servidor, con expiración y rotación al iniciar sesión.
- **Rate limiting** en login, registro, checkout, búsqueda y verificación de códigos, con respuestas que no revelan si una cuenta existe.
- **Validación Zod** de toda entrada externa; consultas siempre parametrizadas (Drizzle).
- **Autorización por recurso:** cada lectura de pedido o dato personal verifica que pertenece al cliente en sesión. Prueba obligatoria de que nadie ve datos ajenos.
- **Pagos:** nunca se almacenan ni pasan por el servidor datos de tarjeta; se usan los campos alojados de la pasarela. Webhooks con firma verificada e idempotentes.
- **Secretos** solo en variables de entorno, validadas al arrancar; `.env*` fuera de git y `.env.example` sin valores reales.
- **Logs sin secretos, tokens, contraseñas ni datos personales.** Sentry con filtrado de datos personales.
- **Datos personales:** solo los necesarios, con consentimiento explícito y registro de la fecha.
- **Dependencias:** lockfile, auditoría en CI (`pnpm audit`) y revisión de cada dependencia nueva.
- **Revisión manual** en el PR de todo cambio que toque pagos, cuentas, datos personales o el ERP.
- Checklist práctica: [`../guias/seguridad.md`](../guias/seguridad.md).

## Alternativas descartadas

- **Delegar la seguridad al CDN o WAF.** Ayuda, pero no sustituye lo anterior.
- **JWT en `localStorage`.** Expuesto a XSS; se prefieren cookies `HttpOnly`.

## Consecuencias

- Algunas decisiones (proveedor de sesión, correo transaccional, pasarela) quedan para ADR propias al llegar a W4 y W6.
- Hay que probar las cabeceras en e2e y el límite de intentos en integración.
