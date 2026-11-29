# Guía de seguridad

Decisiones: [ADR 0004](../adr/0004-seguridad-base.md) y [ADR 0005](../adr/0005-dinero-y-validacion.md). La seguridad pesa más que la velocidad.

## Checklist por PR

- [ ] Toda entrada externa pasa por un esquema Zod.
- [ ] Consultas parametrizadas; sin SQL armado con texto del usuario.
- [ ] Cada lectura o escritura de datos de un cliente verifica que le pertenece.
- [ ] Sin secretos, tokens, contraseñas ni datos personales en logs, errores o URL.
- [ ] Secretos solo por variables de entorno; `.env.example` sin valores reales.
- [ ] Importes como `numeric(14,2)` y texto decimal; sin `float`.
- [ ] Datos de tarjeta nunca tocan nuestro servidor ni nuestra base.
- [ ] Webhooks y eventos: firma verificada y procesamiento idempotente.
- [ ] Rate limiting en login, registro, checkout, búsqueda y códigos.
- [ ] Cookies `HttpOnly`, `Secure`, `SameSite`.
- [ ] Dependencias nuevas justificadas y auditadas.
- [ ] Ningún campo de costo o margen en datos recibidos o enviados.
- [ ] Pruebas de los casos hostiles añadidas.

## Revisión manual obligatoria

Se marca en el PR, en la sección **Revisión manual**, todo cambio que toque:

- pagos y webhooks de la pasarela;
- cuentas de clientes, sesiones y autenticación;
- datos personales (Ley 29733);
- la comunicación con el ERP (API, firma, token).

## Amenazas principales y defensa

| Amenaza                                      | Defensa                                            |
| -------------------------------------------- | -------------------------------------------------- |
| Inyección SQL / XSS                          | Drizzle parametrizado, React escapa, CSP con nonce |
| Fuerza bruta y enumeración de cuentas        | Rate limiting y mensajes uniformes                 |
| Acceso a pedidos ajenos (IDOR)               | Autorización por recurso y prueba dedicada         |
| Evento o webhook falsificado                 | Firma verificada, idempotencia, ventana de tiempo  |
| Doble cobro o pedido duplicado               | Claves de idempotencia, reserva con vencimiento    |
| Precio o stock manipulado desde el navegador | El ERP confirma; la tienda nunca decide            |
| Fuga de costos o márgenes                    | Esquemas que rechazan esos campos; pruebas         |
| Robo de sesión                               | Cookies seguras, expiración, rotación              |
| Cadena de suministro (dependencias)          | Lockfile, auditoría, justificación                 |

## Ley 29733 (datos personales)

- Pide solo lo necesario; DNI o RUC únicamente cuando el pedido lo exija.
- Consentimiento explícito y separado, con fecha registrada.
- Permite ver, corregir y eliminar los datos del cliente.
- Política de privacidad visible antes de recopilar nada.
- Antes de publicar: confirmar con asesoría si hace falta registrar el banco de datos personales.

## Si algo falla

Si aparece un dato sensible en un log o un campo de costo en un evento: se detiene, se reporta, se rota la credencial si corresponde y se añade una prueba que lo impida.
