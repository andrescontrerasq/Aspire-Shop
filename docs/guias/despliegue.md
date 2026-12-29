# Despliegue en el VPS

Instalar, actualizar, volver atrás y recuperar la tienda. Por qué es así: [ADR 0010](../adr/0010-despliegue-y-respaldos.md).

**Estado (2026-12-29):** probado en local y en la CI con `infra/probar-despliegue.sh`. **Nada se probó en un VPS real** (sección 9). Instalarla no es publicarla: para eso hace falta la puerta «E3 → publicar» (sección 8).

## 1. Qué corre

| Servicio   | Qué es                        | Entra desde                             |
| ---------- | ----------------------------- | --------------------------------------- |
| `tienda`   | La web                        | Solo el Caddy del ERP                   |
| `postgres` | Base propia, nunca la del ERP | Solo la tienda y sus tareas; sin puerto |

Lo demás son tareas que se lanzan y terminan: `roles`, `migrar`, `reconciliar` (03:00), `respaldo` (cada 6 horas) y `restaurar`.

## 2. Antes de empezar

- El ERP instalado y encendido en el mismo servidor (`docs/despliegue.md` del ERP), ya ampliado a **4 vCPU y 8 GB**. Su Compose crea la red por la que Caddy llega a la tienda.
- El sitio de la tienda agregado al Caddy del ERP ([pendientes del ERP](../pendientes-erp.md), sección 3).
- La API del ERP abierta para la tienda y su token («Abrir la tienda web», en la guía del ERP).
- DNS en Cloudflare: registros `A` de `aspire.com.pe` y `www` con la IP del servidor, **sin proxy** (nube gris) y sin `AAAA`. **Antes de cambiarlos, revisa que ahí no haya otra página ni toques los registros de correo.**
- Resend con el dominio verificado, y su llave.
- Dos buckets R2 privados, cada uno con su propia llave «Object Read & Write»: `aspire-tienda-fotos` y `aspire-tienda-respaldos`.

**Bucket de respaldos:** una regla de bloqueo (_bucket lock_) de 35 días y una de vencimiento (_lifecycle_) de 36, las dos para el prefijo `copias/`. La llave de cifrado es la del ERP: aquí solo va la pública (`age1…`). La privada nunca toca el servidor.

## 3. Primera instalación

Como `root` en el VPS:

1. Clona el repo (si ya es privado, con una llave de despliegue de solo lectura):
   ```bash
   git clone https://github.com/andrescontrerasq/Aspire-Shop.git /opt/aspire-tienda && cd /opt/aspire-tienda
   ```
2. Crea el archivo de entorno y llénalo. Cada clave sale de `openssl rand -hex 24`:
   ```bash
   install -d -m 700 /etc/aspire-tienda
   install -m 600 infra/produccion.env.example /etc/aspire-tienda/produccion.env
   nano /etc/aspire-tienda/produccion.env
   ```
   **Copia el archivo completo a tu gestor de contraseñas:** el respaldo no lo incluye.
3. Deja un atajo para los comandos de esta guía:
   ```bash
   cat > /usr/local/bin/aspire-tienda <<'FIN'
   #!/bin/sh
   cd /opt/aspire-tienda && exec docker compose -f infra/docker-compose.prod.yml --env-file /etc/aspire-tienda/produccion.env "$@"
   FIN
   chmod 755 /usr/local/bin/aspire-tienda
   ```
4. Construye las imágenes, una a la vez y con las tiendas cerradas (comparte servidor con la caja):
   ```bash
   sed -i "s/^VERSION=.*/VERSION=$(git rev-parse --short HEAD)/" /etc/aspire-tienda/produccion.env
   COMPOSE_PARALLEL_LIMIT=1 aspire-tienda --profile tareas build
   ```
5. Prepara la base y enciende:
   ```bash
   aspire-tienda up -d --wait postgres
   aspire-tienda run --rm roles
   aspire-tienda run --rm migrar
   aspire-tienda up -d --wait
   ```
6. Trae el catálogo y las fotos del ERP:
   ```bash
   aspire-tienda run --rm reconciliar
   ```
   Debe decir `"reconciliacion":"ok"`.
7. Haz el primer respaldo y programa las tareas:
   ```bash
   aspire-tienda run --rm respaldo
   install -m 644 infra/systemd/aspire-tienda-* /etc/systemd/system/
   systemctl daemon-reload
   systemctl enable --now aspire-tienda-respaldo.timer aspire-tienda-reconciliar.timer
   systemctl list-timers 'aspire-tienda-*'
   ```
8. Desde una IP permitida abre `https://aspire.com.pe`. Con el celular en datos móviles debe decir «Próximamente».
9. Haz la prueba de restauración (6.1). **No se publica sin ella.**

## 4. Actualizar

Hay unos segundos de corte.

```bash
cd /opt/aspire-tienda && git log --oneline -1   # anota el commit actual, para volver atrás
aspire-tienda run --rm respaldo                 # siempre, antes de migrar
git pull --ff-only
sed -i "s/^VERSION=.*/VERSION=$(git rev-parse --short HEAD)/" /etc/aspire-tienda/produccion.env
COMPOSE_PARALLEL_LIMIT=1 aspire-tienda --profile tareas build
aspire-tienda stop tienda
aspire-tienda run --rm roles
aspire-tienda run --rm migrar
aspire-tienda up -d --wait
```

Después abre la portada, una ficha y `/api/salud`. Guarda las tres últimas versiones (`docker images 'aspire-tienda/*'`) y borra las más viejas por su etiqueta.

## 5. Volver atrás

**Si las migraciones solo agregaron cosas** (lo normal), se vuelve al código anterior y la base se queda como está:

```bash
cd /opt/aspire-tienda && git checkout <commit anterior>
sed -i "s/^VERSION=.*/VERSION=<commit anterior>/" /etc/aspire-tienda/produccion.env
aspire-tienda up -d --wait
```

`VERSION` debe ser igual a la etiqueta de la imagen. Para actualizar de nuevo: `git checkout main`.

**Si una migración cambió o borró datos**, se restaura el respaldo hecho antes de actualizar (6.2).

## 6. Restaurar

La llave privada entra desde **tu computadora** por SSH y no se guarda en el servidor. `restaurar` solo acepta una base vacía; si la llave no es o el archivo está cortado, no deja nada a medias. `aspire-tienda run --rm restaurar` muestra los respaldos que hay.

### 6.1 Prueba mensual

En una base aparte, sin tocar la real. En el VPS:

```bash
aspire-tienda exec postgres psql -U tienda -d postgres -c 'create database prueba_restauracion'
aspire-tienda run --rm -e PGDATABASE=prueba_restauracion roles
```

Desde tu computadora, en Git Bash (en PowerShell `<` no funciona):

```bash
ssh root@<vps> 'aspire-tienda run --rm -T -e PGDATABASE=prueba_restauracion restaurar restaurar ultimo' < respaldo-aspire.txt
```

En el VPS, compara y borra **solo la de prueba**:

```bash
for base in tienda prueba_restauracion; do
  aspire-tienda exec -T postgres psql -U tienda -d $base -c 'select (select count(*) from reclamos) as reclamos, (select count(*) from clientes_web) as cuentas'
done
aspire-tienda exec postgres psql -U tienda -d postgres -c 'drop database prueba_restauracion'
```

Anota el resultado en la sección 10.

### 6.2 Reemplazar la base dañada

La dañada se conserva con otro nombre.

```bash
systemctl stop aspire-tienda-respaldo.timer aspire-tienda-reconciliar.timer
aspire-tienda stop tienda
aspire-tienda exec postgres psql -U tienda -d postgres -c 'alter database tienda rename to tienda_previa' -c 'create database tienda'
aspire-tienda run --rm roles
```

Desde tu computadora:

```bash
ssh root@<vps> 'aspire-tienda run --rm -T restaurar restaurar ultimo' < respaldo-aspire.txt
```

Sigue con 6.4 antes de encender.

### 6.3 Servidor perdido

Primero el ERP, con su guía. Luego la sección 3 hasta el paso 4, con el archivo de entorno guardado. Después `aspire-tienda up -d --wait postgres` y `aspire-tienda run --rm roles`. **No corras `migrar` antes de restaurar:** la base debe estar vacía. Restaura como en 6.2 y sigue con 6.4.

### 6.4 Antes de volver a encender

Lo que pasó entre el respaldo y la falla no está en la base restaurada.

1. **Rescata lo que se pueda de la base dañada.** Solo si `tienda_previa` todavía se lee; si no, sigue con el paso 2:
   ```bash
   base() { aspire-tienda exec -T postgres psql -U tienda -v ON_ERROR_STOP=1 -At -d "$@"; }
   ultimo=$(base tienda -c 'select coalesce(max(correlativo), 0) from reclamos')
   base tienda_previa -c "copy (select * from reclamos where correlativo > $ultimo) to stdout" | base tienda -c 'copy reclamos from stdin'
   diff <(base tienda -c 'select id from clientes_web order by 1') <(base tienda_previa -c 'select id from clientes_web order by 1')
   ```
   `COPY 3` quiere decir que volvieron 3 reclamos. En la última lista:
   - `<` es una cuenta **eliminada después del respaldo**: elimínala otra vez con `base tienda -c "delete from clientes_web where id in ('<id>')"`.
   - `>` es una cuenta nueva que se perdió: esa persona tendrá que registrarse otra vez.
2. **Cierra todas las sesiones.** El respaldo puede revivir una que ya se había cerrado:
   ```bash
   aspire-tienda exec postgres psql -U tienda -d tienda -c 'delete from sesiones_web'
   ```
3. **Salta números del Libro de Reclamaciones.** Los entregados después del respaldo se repetirían:
   ```bash
   aspire-tienda exec postgres psql -U tienda -d tienda -c "select setval('reclamos_correlativo_seq', greatest((select last_value from reclamos_correlativo_seq), (select coalesce(max(correlativo), 0) from reclamos)) + 100)"
   ```
4. Enciende y ponte al día con el ERP:
   ```bash
   aspire-tienda run --rm migrar
   aspire-tienda up -d --wait
   aspire-tienda run --rm reconciliar
   systemctl start aspire-tienda-respaldo.timer aspire-tienda-reconciliar.timer
   ```

Los pedidos y sus pagos no se pierden: los guarda el ERP.

**Si la base dañada no se pudo leer:**

- Quien reclamó en ese lapso tiene su constancia, pero Aspire no tiene el reclamo. **Consulta con el abogado cómo contactarlos y registrarlos:** hay plazo legal para responder.
- Las cuentas eliminadas en ese lapso vuelven a aparecer y no hay cómo saber cuáles son. Se elimina de nuevo a quien lo pida.

**Cuando todo esté bien, borra `tienda_previa`:** tiene datos personales. Comprueba antes que la tienda funciona y que hay un respaldo nuevo.

```bash
aspire-tienda exec postgres psql -U tienda -d postgres -c 'drop database tienda_previa'
```

## 7. Operación

| Tarea                           | Cómo                                                                                           |
| ------------------------------- | ---------------------------------------------------------------------------------------------- |
| Ver si el respaldo corrió       | `journalctl -u aspire-tienda-respaldo -n 30`. Una vez por semana: **hoy nadie avisa si falla** |
| Ver si la reconciliación corrió | `journalctl -u aspire-tienda-reconciliar -n 30`, `/api/salud` o el aviso del ERP a las 06:00   |
| Errores de la web               | `aspire-tienda logs --tail 50 tienda`                                                          |
| Espacio y memoria               | `df -h`, `docker system df`, `docker stats --no-stream`                                        |
| El ERP rehízo su red (`down`)   | `aspire-tienda up -d --force-recreate tienda`                                                  |

**Cambiar claves.** Se edita `/etc/aspire-tienda/produccion.env`, se actualiza la copia del gestor y:

| Clave                    | Pasos y efecto                                                                                                                     |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `DB_*_PASSWORD`          | `aspire-tienda run --rm roles` y `aspire-tienda up -d --wait`. Unos segundos de corte                                              |
| `POSTGRES_PASSWORD`      | Primero en la base: `aspire-tienda exec postgres psql -U tienda -d tienda -c '\password tienda'`. Luego el archivo                 |
| `AUTH_SECRETO`           | Cierra todas las sesiones y anula los enlaces de correo pendientes                                                                 |
| `EVENTOS_SECRETO_ACTUAL` | El valor viejo pasa a `EVENTOS_SECRETO_ANTERIOR`; se enciende la tienda, luego se cambia en el ERP y al final se vacía el anterior |
| `ERP_API_TOKEN`          | Se crea el nuevo en el ERP, se cambia aquí y se desactiva el viejo                                                                 |
| R2 y Resend              | Se crea la nueva, `aspire-tienda up -d --wait` y se borra la vieja                                                                 |

## 8. Publicar

Solo con el ERP estable en el VPS y la orden de Andrés. Además de lo de la sección 9: datos de la empresa, privacidad y términos revisados por el abogado, Izipay en producción y la [prueba conjunta](prueba-conjunta.md) repetida en el servidor.

1. `SITE_INDEXABLE=true` y `PEDIDOS_WEB_ACTIVOS=true`, y `aspire-tienda up -d --wait`.
2. En el ERP, `TIENDA_VISITAS=0.0.0.0/0` y `aspire up -d caddy`.
3. Desde el celular con datos móviles: portada, ficha, búsqueda y una compra real pequeña.
4. Encender el vigilante externo de `/api/salud` ([monitoreo](monitoreo.md)).

Para cerrar de urgencia: `TIENDA_VISITAS` con solo las IP de Aspire. Para dejar la web y no vender: `PEDIDOS_WEB_ACTIVOS=false`.

## 9. Lo que falta comprobar en el VPS real

- [ ] Certificado y DNS de `aspire.com.pe` y `www`.
- [ ] Caddy ve la IP real de los visitantes, y la tienda también (límites de búsqueda y reclamos).
- [ ] La tienda llega a la API del ERP por su dirección pública estando en el mismo servidor, y con qué IP la ve Caddy (`TIENDA_IPS`).
- [ ] Los eventos del ERP llegan a `https://aspire.com.pe/api/eventos`.
- [ ] R2: subir y leer fotos y respaldos; que la llave no pueda borrar, sobrescribir ni quitar el bloqueo.
- [ ] Los timers corren a sus horas y los servicios vuelven tras reiniciar.
- [ ] La memoria alcanza con el ERP encendido, y la caja no se pone lenta con la tienda bajo [carga](fallos-y-carga.md).
- [ ] Un correo real de registro y otro de recuperación.

## 10. Pruebas de restauración

| Fecha      | Dónde                                                  | Resultado                                                                     |
| ---------- | ------------------------------------------------------ | ----------------------------------------------------------------------------- |
| 2026-12-29 | Local, PostgreSQL limpio y almacenamiento simulado     | Base idéntica (datos, permisos, índices y restricciones)                      |
| 2026-12-29 | Local, los pasos de 6.1, 6.2 y 6.4 como están escritos | Se rescató un reclamo posterior al respaldo y se detectó una cuenta eliminada |
