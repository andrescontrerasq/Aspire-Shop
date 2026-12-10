# 0007. Sesión y cuentas de clientes (W4)

**Estado:** Aceptada (2026-12-09) · **Aplica a:** `Aspire-Shop`

## Contexto

La W4 agrega cuentas de clientes: registro, inicio de sesión, recuperación de contraseña, direcciones y consentimiento. Es lo primero que guarda datos personales (Ley 29733) y credenciales, así que lo decidido aquí pesa en todo lo que viene (pedido, pago, historial, puntos).

La [ADR 0004](0004-seguridad-base.md) ya fija cookies `HttpOnly`/`Secure`/`SameSite`, sesiones en servidor con expiración y rotación, límites en login y registro, respuestas que no revelan si una cuenta existe y prueba de que nadie ve datos ajenos. Dejó para esta ADR el proveedor de sesión y el correo transaccional. La [ADR 0002](0002-stack-base.md) anticipó Better Auth, como el ERP.

Restricciones:

- La tienda tiene su propia base de datos. Las cuentas viven aquí, nunca en el ERP (regla de oro 1).
- El ERP decide quién es el cliente por **documento** (DNI o RUC) al llegar un pedido (W5). La cuenta web solo aporta su propio id (`cliente_web_id`) y el consentimiento con su fecha.
- Una sola persona programa y mantiene esto: conviene no escribir criptografía ni lógica de sesión propia.
- El dominio y la cuenta de Resend aún no existen; la W4 no puede esperarlos.

## Decisión

**Proveedor de sesión: Better Auth**, con adaptador de Drizzle sobre la base de la tienda.

- Correo y contraseña como único método de ingreso. Sin inicio de sesión social por ahora.
- La contraseña la procesa la biblioteca (hash con sal y costo adaptativo). El código de la tienda nunca la guarda, la compara ni la registra en logs.
- Sesión en servidor (tabla `sesiones`), con cookie `HttpOnly`, `Secure`, `SameSite=Lax` y prefijo `__Host-`. Expira por inactividad y por tope absoluto, y se **rota al iniciar sesión**. Cerrar sesión la borra en el servidor.
- Verificación de correo obligatoria antes de poder usar la cuenta para comprar. Recuperación de contraseña con enlace de un solo uso y vida corta; al cambiarla se cierran las demás sesiones.
- Toda entrada (formularios, parámetros, tokens) se valida con Zod antes de llegar a la biblioteca.

**Datos mínimos (Ley 29733):**

- Al registrarse: correo, contraseña, nombre y la casilla de aceptación de la política de privacidad, con la versión del texto y la fecha.
- **El documento (DNI o RUC) no se pide al registrarse.** Se pide al comprar o desde el perfil, y se valida con el dígito verificador.
- Dirección y teléfono son opcionales y se guardan solo si la cliente los da.
- El consentimiento de contacto comercial es una casilla aparte, desmarcada por defecto, revocable en `/cuenta`. Cada cambio queda como registro con fecha; no se edita el anterior.
- La cliente puede **eliminar su cuenta**. Se borran sus datos personales; los pedidos ya enviados al ERP no se tocan desde aquí.

**Correo transaccional detrás de una interfaz.** La W4 programa contra `EnviadorDeCorreo` con dos implementaciones: un simulador (escribe en memoria y en consola local, solo en desarrollo y pruebas) y Resend. Resend se conecta cuando haya dominio, sin cambiar el código de cuentas. En producción, si falta la configuración del correo, la aplicación **no arranca** (validación del entorno), en lugar de simular en silencio. El correo nunca lleva la contraseña, y los registros del servidor solo incluyen ids y tipo de mensaje, nunca la dirección ni el cuerpo.

**Límites de solicitudes** en PostgreSQL, como los de búsqueda y reclamos:

- Inicio de sesión: por IP y por correo.
- Registro: por IP.
- Recuperación de contraseña y reenvío de verificación: por IP y por correo.
- Todas las respuestas son iguales exista o no la cuenta.

**Autorización por recurso.** Ninguna consulta de dirección, perfil o consentimiento acepta un id de cliente desde el cliente: siempre se toma de la sesión. Una prueba de integración confirma que una cuenta no lee ni modifica datos de otra.

**CSRF.** Las acciones del servidor de Next.js comparan origen. Las rutas de la biblioteca solo aceptan los orígenes configurados (`SITE_URL`).

## Alternativas descartadas

- **Sesiones propias con Argon2id y cookies.** Menos dependencias, pero obliga a escribir y mantener a mano rotación, recuperación, verificación y límites: justo donde un error cuesta más. Se descarta mientras Better Auth cubra el caso.
- **Auth.js (NextAuth).** Está pensado para inicio de sesión social; el flujo de correo y contraseña es secundario y queda más incómodo que en Better Auth.
- **Servicio externo de identidad (Clerk, Auth0, Supabase Auth).** Sacaría datos personales de clientes de la base propia y sumaría un proveedor de pago y una dependencia en el camino de compra.
- **JWT sin estado.** No se puede revocar una sesión robada ni cerrar las demás al cambiar la contraseña. Contradice la ADR 0004.
- **Pedir DNI o RUC al registrarse.** Más fricción y más datos de los necesarios, sin beneficio hasta que haya un pedido.
- **Esperar al dominio para empezar.** Bloquearía la W4 por una decisión que no afecta al diseño; la interfaz con simulador lo evita.

## Consecuencias

- **Dependencia nueva** (`better-auth`), justificada arriba. Al implementarla se verifica en su documentación: compatibilidad con la versión de Next.js en uso, el esquema que genera para Drizzle y las opciones de cookie y rotación. Si algo no cumple esta ADR, se corrige aquí antes de seguir.
- Las tablas de la biblioteca (usuarios, sesiones, cuentas, verificaciones) van en una **migración nueva**, junto con `direcciones` y `consentimientos`. Nunca se edita una migración aplicada.
- **Cada PR de la W4 pasa por revisión manual** (cuentas y datos personales).
- La política de privacidad (`/privacidad`) se actualiza con los datos nuevos antes de abrir el registro.
- Pruebas que garantizan la decisión:
  - Unitarias: validaciones de contraseña, documento, teléfono y dirección.
  - Integración: límites por IP y por correo, rotación de sesión, enlace de un solo uso, cierre de las demás sesiones al cambiar la contraseña y aislamiento entre cuentas.
  - e2e: registro, verificación, ingreso, cierre y recuperación; cookies con sus atributos; mensajes iguales exista o no la cuenta.
- Pendiente de decisión posterior: inicio de sesión social, verificación en dos pasos para clientes y vinculación con el historial de compras de tienda física (W8, con código al correo o WhatsApp que ya tiene el ERP).

## Precisiones al implementar (2026-12-09, entrega 3a)

Verificadas con Better Auth 1.7.30 y pruebas de integración; no cambian la decisión.

- **Prefijo de la cookie:** en producción la biblioteca usa `__Secure-` (con `Secure`, `HttpOnly` y `SameSite=Lax`), no `__Host-`. Se acepta: protege igual contra cookies puestas desde subdominios inseguros en lo que importa aquí.
- **Sesión:** vence a los **7 días sin uso** y se renueva como máximo una vez al día. El **tope absoluto** (30 días desde el ingreso) no lo trae la biblioteca; se comprueba en el ayudante que lee la sesión (entrega 3b).
- **Habilitación de las cuentas:** si falta `AUTH_SECRETO` o el correo no está configurado (en producción, sin Resend), las cuentas **no se habilitan** y el error nombra la variable; el resto de la tienda (catálogo, carrito) sigue funcionando. Sustituye a «la aplicación no arranca» para no tumbar la tienda por un problema de correo.
- **IP del visitante:** Better Auth toma la primera IP de `x-forwarded-for`, que el visitante puede falsear. La ruta de Next calculará la IP con `ipDelVisitante` (proxies de confianza, contando desde la derecha) y la pasará en la cabecera interna `x-ip-cliente`, que sobrescribe lo que mande el visitante (entrega 3b).
- **Límite por correo:** propio, en la tabla `limites_auth`, con un hash del correo (la tabla no guarda correos). El límite por IP es el de la biblioteca, en la misma tabla.
- **Verificación de correo:** el enlace es un token firmado con vencimiento de 1 hora. Reusarlo no abre sesión ni cambia nada. El enlace de **recuperación** sí es de un solo uso.

## Precisiones al implementar (2026-12-10, entrega 3b)

- **Ruta pública mínima:** `/api/auth/*` solo responde a `GET /verify-email` y `GET /reset-password/<token>` (los enlaces del correo). Registrar, ingresar, salir y recuperar van por acciones del servidor; todo lo demás de la biblioteca da 404.
- **Consentimiento atómico:** un gancho de creación de usuario guarda la aceptación de la privacidad y la casilla de contacto en el mismo momento; sin ese contexto no se crea la cuenta, y si no se puede guardar se borra la cuenta recién creada. Con la verificación obligatoria, la biblioteca responde 200 con un usuario sintético en esos casos (no revela nada).
- **Límite por IP en las acciones:** como el de la biblioteca solo rige en su ruta HTTP, las acciones aplican el suyo en `limites_auth` (clave `ip:<acción>:<ip>`).
- **Tope absoluto de 30 días:** se comprueba en `obtenerSesion()` y revoca la sesión en el servidor.
