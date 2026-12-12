# Reconciliación nocturna

> **Fuente:** `../Aspire-ERP/docs/modulos/tienda.md`, secciones 8 y 8.1. Si esta guía difiere, manda la spec.

`pnpm reconciliar` compara la copia del catálogo de la tienda con el ERP y corrige lo que se perdió por el camino de los eventos. Nunca gana la copia de la tienda.

## Qué hace

1. Pide `GET /v1/catalogo/instantanea` al ERP con el token de servicio, página por página (500 por página). Cada item es el último evento de una entidad: su estado completo y su `version`.
2. Si la tienda no tiene la entidad o tiene una `version` menor, **aplica la del ERP** con los mismos aplicadores que el receptor de eventos. Con una versión igual o mayor no toca nada.
3. Lo que la tienda muestra y el ERP ya no publica **se oculta**: el producto queda `publicado = false`, la categoría y la marca inactivas, y el precio y el nivel de disponibilidad del SKU se borran. No se toca lo que llegó en vivo con una versión más nueva que la instantánea.
4. Informa al ERP con `POST /v1/reconciliacion`: `fecha` (el día en Lima), `corrio_en` y cuántas diferencias corrigió por tipo (`producto`, `precio`, `disponibilidad`, `tarifa_envio`). Solo conteos.
5. Después de reconciliar, baja las fotos que falten (ADR 0008) sin que eso cuente como fallo de la reconciliación: `pnpm fotos:sincronizar` hace solo ese paso.
6. Guarda la corrida en la tabla `reconciliaciones` (conteos de los seis tipos y si el ERP recibió el informe).

Las diferencias de categoría y marca se corrigen igual, pero el contrato no las lleva: quedan solo en `reconciliaciones`.

## Configuración

En el `.env`: `ERP_API_URL` (https; http solo hacia `localhost` fuera de producción) y `ERP_API_TOKEN` (el que crea el ERP con `pnpm db:token-tienda crear <nombre>`). Sin ellas, el comando termina con error y no hace nada.

## Cuándo corre

Todos los días a las **03:00 de Lima** (08:00 UTC; Perú no tiene horario de verano). En el VPS, una línea de cron del usuario que corre la tienda:

```
CRON_TZ=America/Lima
0 3 * * * cd /ruta/a/aspire-shop && pnpm reconciliar >> /var/log/aspire-shop/reconciliacion.log 2>&1
```

(o `0 8 * * *` si el cron del servidor está en UTC y no acepta `CRON_TZ`). Se define al desplegar la tienda.

## Si falla

- **El ERP no responde o la instantánea no cumple el contrato:** no se oculta nada y no se informa. A las 06:00 de Lima el ERP muestra «La reconciliación de la web no corrió».
- **Instantánea vacía con productos a la vista:** se trata como error de configuración (otra base u otro token) y no se vacía la tienda.
- **El informe no llega:** lo corregido queda aplicado y la corrida se guarda como `no_informado`; el ERP avisará «no corrió». Reintentar es seguro: la misma corrida no se duplica en el ERP.
- El registro solo lleva conteos: nunca el token, la URL ni datos de las entidades.
- Diferencias todas las noches significan que se están perdiendo eventos: se investiga el envío del ERP.

## Probarla de punta a punta en local

Con el ERP y su API encendidos (`pnpm dev` en `Aspire-ERP`) y el worker publicando: se pierde **un** evento a propósito (por su id, nunca con un cambio masivo), se corre `pnpm reconciliar` y se comprueba que la tienda lo corrigió, que el informe dice 1 diferencia del tipo correcto y que el aviso aparece en el encabezado del ERP.
