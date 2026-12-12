# 0008. Fotos de producto: descarga del ERP y almacenamiento

**Estado:** Aceptada (2026-12-11) · **Aplica a:** `Aspire-Shop`

## Contexto

El ERP es dueño de la foto principal de cada producto y color. La spec (`tienda.md` 4.7) dice que la tienda la baja **una vez** con `GET /v1/fotos/{id}` y la sirve desde su propio CDN: el ERP no queda abierto a internet. Hasta ahora la tienda guardaba los datos de la foto (id, hash, ancho y alto) pero nunca la imagen, y la ficha y las tarjetas muestran marcadores.

Restricciones:

- La respuesta del ERP es una entrada externa (regla 6): se valida tipo, tamaño y contenido.
- Un evento no puede fallar ni tardar porque una foto no baje: el catálogo es lo importante.
- La web pasará a otro servidor cuando haya tráfico real «sin cambiar código» (roadmap), y la tienda tendrá fotos propias (ángulos, modelo puesto) que no se pueden regenerar desde el ERP. Un disco de VPS no sirve de base para eso.

## Decisión

- **El almacenamiento va detrás de una interfaz** (`AlmacenDeFotos`: `existe`, `guardar`, `leer`), como el correo. Hoy hay una implementación de **carpeta local** (desarrollo y pruebas). Para **producción** se implementa un adaptador de **bucket R2** propio de la tienda (`aspire-tienda-fotos`, con su propia llave, distinto del bucket del ERP) en un PR posterior, cuando haya cuenta y dominio.
- **Claves inmutables:** `<id>-<hash>.jpg`. Una foto nueva es un archivo nuevo; el archivo nunca cambia. La clave se valida siempre con una expresión exacta: nada puede salir de la carpeta.
- **Descarga desacoplada de los eventos.** El evento solo guarda los metadatos (como antes). Un sincronizador baja las fotos que faltan:
  - se solicita en segundo plano al procesar un evento `producto` (sin esperar y sin que su fallo afecte al evento);
  - corre **una vez a la vez**: las solicitudes mientras corre se juntan en una repetición;
  - también lo hace la reconciliación nocturna y `pnpm fotos:sincronizar` (carga inicial o reparación).
- **Qué se acepta de la respuesta:** estado 200 con `image/jpeg`, hasta 8 MB (anunciados y reales), sin redirecciones, JPEG completo (firma y marca de fin) y **SHA-256 igual al `hash` del evento**. Lo demás se descarta y se cuenta como fallo. Un 404 se cuenta aparte (la foto ya no está publicada o se reemplazó); no se reintenta.
- **Reintentos:** hasta 4 intentos ante errores de red, 5xx o 429 (respetando `Retry-After`). Una foto que falla se reintenta en la próxima corrida.
- **Concurrencia:** 4 descargas a la vez (el ERP admite 120 por minuto por token).
- **Registro:** solo conteos (descargadas, ya estaban, no encontradas, fallidas). Nunca ids, hashes, la URL ni el token.

## Alternativas descartadas

- **Descargar dentro de la transacción del evento.** Una foto lenta o caída retrasaría o haría fallar el evento, y el ERP reintentaría todo el lote.
- **Guardar la foto en la base.** Hincha la base y los respaldos, y no se sirve bien desde un CDN.
- **Carpeta del VPS también en producción.** Es lo más barato hoy, pero obliga a migrar archivos cuando la web cambie de servidor y no sirve para las fotos propias de la tienda.
- **Servir las fotos directamente desde el ERP.** Lo deja abierto a internet y contradice la spec.
- **Confiar en la cabecera o la extensión.** Se valida el contenido y el hash.

## Consecuencias

- La carga inicial (~500 fotos) tarda unos minutos y se reparte en corridas; cada foto se baja una sola vez.
- Si el ERP está apagado, la tienda sigue mostrando el catálogo y las fotos que ya tiene; las que faltan se bajan cuando vuelva.
- **Revisión manual en el PR:** comunicación con el ERP y entrada externa de archivos.
- Pruebas: la validación y el almacén (unitarias), el cliente de descarga con un ERP simulado (unitarias), el sincronizador contra PostgreSQL (integración: hash distinto, no-JPEG, 404, fallo parcial, idempotencia) y una prueba de humo del recorrido completo (evento firmado, ERP simulado, archivo en disco).
- **Mostrarlas (PR 2):** la tabla `fotos_en_tienda` anota lo que ya está en el almacén; el catálogo solo une las fotos anotadas, así que nunca sale una imagen rota. La ruta `/fotos/<id>-<hash>.jpg` las sirve con caché inmutable y ETag (404 para cualquier clave que no tenga esa forma exacta), y `next/image` entrega a cada pantalla el tamaño que necesita, con la foto entera sin recortar. Sin foto se sigue mostrando el marcador.
- **Adaptador del bucket (PR 3):** `src/fotos/almacen-r2.ts` habla con la API S3 de R2 con `aws4fetch` (unos 6 KB, firma sobre `fetch`; se descartó `@aws-sdk/client-s3` por su peso para tres operaciones). Se elige con `FOTOS_ALMACEN=r2` y exige `R2_CUENTA_ID`, `R2_BUCKET_FOTOS`, `R2_ACCESS_KEY_ID` y `R2_SECRET_ACCESS_KEY`; el arranque falla nombrando la que falte, nunca su valor. Sube con `Cache-Control` inmutable, no sigue redirecciones y sus errores llevan solo el estado HTTP. **Sin probar contra Cloudflare real** (falta cuenta y llaves): prueba manual pendiente al crear el bucket.
