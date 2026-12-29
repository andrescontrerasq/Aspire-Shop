# 0010. Despliegue en el VPS del ERP y respaldos de la tienda

**Estado:** Aceptada (Andrés, 2026-12-29) · **Aplica a:** `infra/`, producción · **Relacionadas:** ERP-0019, ERP-0022, 0006, 0008 y 0009

## Contexto

La tienda no tenía cómo instalarse ni recuperarse. El ERP ya decidió su despliegue (ERP-0022) y el roadmap pide empezar en el mismo servidor. El catálogo se recupera del ERP; las cuentas, los consentimientos y los reclamos **solo existen en la base de la tienda**.

## Decisión

- **Mismo VPS que el ERP** (4 vCPU y 8 GB), en un proyecto de Docker aparte, con su propio PostgreSQL y límites de memoria. Imágenes construidas en el servidor, con el commit como etiqueta.
- **Se entra por el Caddy del ERP.** La tienda no publica puertos. Hasta publicar, solo abre para las IP de Aspire.
- **Dirección:** `aspire.com.pe`; `www` redirige ahí. Por eso HSTS no incluye subdominios.
- **Sin CDN al inicio.** Se activa con tráfico real; antes hay que enseñarle a Caddy a leer la IP del visitante que manda Cloudflare y subir `PROXIES_CONFIABLES`.
- **Tres usuarios de base:** el de la tienda no puede crear, cambiar ni borrar tablas; el de respaldo solo lee.
- **Usuarios y migraciones, a mano**, nunca al arrancar.
- **Respaldo cada 6 horas**, cifrado con `age` antes de salir y subido a un bucket R2 propio con bloqueo de **35 días**, sin copias mensuales. La llave es la misma del ERP.
- **Sin respaldo configurado, el Compose no arranca.**

## Alternativas descartadas

- **Servidor aparte desde el inicio.** Aísla mejor, pero duplica el costo y el mantenimiento sin tráfico que lo pida. Se puede mudar sin cambiar código.
- **Compartir el PostgreSQL del ERP.** Rompe la primera regla de oro y une dos sistemas que deben caerse por separado.
- **Un respaldo al día, como el ERP.** Se perdería hasta un día de reclamos y cuentas.
- **Copias mensuales por 12 meses.** Guardarían datos personales mucho después de que alguien elimine su cuenta.
- **Llave de cifrado propia.** Otra llave que perder, para la misma persona.

## Consecuencias

- Si cae el servidor, caen el ERP y la tienda.
- En el peor caso se pierden 6 horas de cuentas y reclamos.
- Restaurar puede revivir una cuenta eliminada después del respaldo y repetir números de reclamo: la guía dice qué hacer con cada uno.
- `infra/probar-despliegue.sh` instala, respalda y restaura en cada PR. R2 y el VPS reales quedan por comprobar.
- Pasos: [`guias/despliegue.md`](../guias/despliegue.md).
