#!/usr/bin/env bash
# Levanta el Compose de producción en este equipo con claves al azar, comprueba que todo responde y lo
# borra al terminar. Usa su propio proyecto de Docker (aspire-tienda-prueba): no toca la base de
# desarrollo ni ningún .env. Lo corre también la CI.
#   bash infra/probar-despliegue.sh               construye, prueba y borra
#   CONSERVAR=1 bash infra/probar-despliegue.sh   lo deja encendido para verlo en el navegador
#   SIN_CONSTRUIR=1 …                             usa las imágenes ya construidas (aspire-tienda/*:prueba)
set -euo pipefail
cd "$(dirname "$0")/.."
# Git Bash cambiaría las rutas de los contenedores por rutas de Windows.
export MSYS_NO_PATHCONV=1

azar() { od -An -N24 -tx1 /dev/urandom | tr -d ' \n'; }
paso() { printf '\n▶ %s\n' "$*"; }
fallar() { printf '✗ %s\n' "$*" >&2; exit 1; }

PROYECTO=aspire-tienda-prueba
RED_CADDY=$PROYECTO-caddy
RED_PRUEBA=172.31.251
SITIO=tienda.localhost
entorno="$(mktemp)"
# La imagen de respaldo trae age-keygen: hace falta la llave antes de escribir el entorno.
[ "${SIN_CONSTRUIR:-}" = 1 ] || docker build -q -t aspire-tienda/respaldo:prueba infra/respaldo >/dev/null
llave_privada="$(docker run --rm aspire-tienda/respaldo:prueba age-keygen 2>/dev/null)"
otra_llave="$(docker run --rm aspire-tienda/respaldo:prueba age-keygen 2>/dev/null)"
ruta() { if command -v cygpath >/dev/null; then cygpath -m "$1"; else echo "$1"; fi; }
cat > "$entorno" <<ENV
VERSION=prueba
RED_CADDY=$RED_CADDY
POSTGRES_PASSWORD=$(azar)
DB_MIGRADOR_PASSWORD=$(azar)
DB_APP_PASSWORD=$(azar)
DB_RESPALDO_PASSWORD=$(azar)
SITE_URL=https://$SITIO
EVENTOS_SECRETO_ACTUAL=$(azar)
AUTH_SECRETO=$(azar)
RESEND_API_KEY=prueba
CORREO_REMITENTE=prueba@ejemplo.pe
FOTOS_ALMACEN=carpeta
ERP_API_URL=https://erp.prueba
ERP_API_TOKEN=$(azar)
CA_PRUEBA=$(ruta "$entorno.ca")
RESPALDO_S3_URL=http://r2:9000
RESPALDO_BUCKET=aspire-tienda-respaldos
RESPALDO_LLAVE_ID=$(azar)
RESPALDO_LLAVE_SECRETA=$(azar)
RESPALDO_LLAVE_PUBLICA=$(sed -n 's/^# public key: //p' <<<"$llave_privada")
ENV
ruta_entorno="$(ruta "$entorno")"

dc() {
  docker compose -p "$PROYECTO" --env-file "$ruta_entorno" \
    -f infra/docker-compose.prod.yml -f infra/docker-compose.prueba.yml "$@"
}
borrar() {
  dc --profile tareas --profile erp --profile respaldo down -v --remove-orphans >/dev/null 2>&1 || true
  docker network rm "$RED_CADDY" >/dev/null 2>&1 || true
}
limpiar() {
  codigo=$?
  if [ "$codigo" -ne 0 ]; then dc --profile erp --profile respaldo logs --tail 15 || true; fi
  if [ "${CONSERVAR:-}" = 1 ]; then
    echo "Encendido (proyecto $PROYECTO) en https://$SITIO:${PUERTO_PRUEBA:-8444}. Claves en $entorno"
  else
    borrar
    rm -f "$entorno" "$entorno".*
  fi
  exit "$codigo"
}
trap limpiar EXIT

sql() { dc exec -T postgres psql -U tienda -d tienda -v ON_ERROR_STOP=1 -Atc "$1"; }

# Restos de una corrida interrumpida: el volumen guardaría otra clave de PostgreSQL.
borrar
docker network create --subnet "$RED_PRUEBA.0/24" --ip-range "$RED_PRUEBA.128/25" \
  --gateway "$RED_PRUEBA.1" "$RED_CADDY" >/dev/null

if [ "${SIN_CONSTRUIR:-}" != 1 ]; then
  paso "Construir las imágenes"
  for servicio in tienda migrar; do dc --profile tareas build --quiet "$servicio"; done
fi

paso "Base de datos, roles y migraciones"
dc up -d --wait postgres >/dev/null 2>&1
dc run --rm -T roles
dc run --rm -T migrar
# Otra vez, ya con tablas: se debe poder repetir para cambiar una clave.
dc run --rm -T roles >/dev/null
echo "✓ $(sql 'select count(*) from drizzle.__drizzle_migrations') migraciones; los roles se pueden repetir"

paso "Permisos de cada usuario de la base"
# rechaza <rol> <descripción> <sql>: la base debe negarse por permisos, no por otro error.
rechaza() {
  local salida
  salida="$(dc exec -T postgres psql -U "$1" -d tienda -v ON_ERROR_STOP=1 -v VERBOSITY=verbose -Atc "$3" 2>&1)" &&
    fallar "$1 pudo $2"
  grep -qE '42501|25006' <<<"$salida" || fallar "$1 al $2 falló por otra causa: $salida"
  echo "✓ $1 no puede $2"
}
rechaza tienda_app "crear tablas" "create table public.intrusa (id int)"
rechaza tienda_app "borrar una tabla" "drop table public.reclamos"
rechaza tienda_app "vaciar una tabla de golpe" "truncate public.reclamos"
rechaza tienda_app "leer las migraciones" "select * from drizzle.__drizzle_migrations"
rechaza tienda_respaldo "escribir" "delete from public.reclamos"
rechaza tienda_respaldo "escribir aunque quite el modo de solo lectura" \
  "set default_transaction_read_only = off; begin read write; delete from public.reclamos"

paso "Tienda"
dc up -d --wait tienda caddy >/dev/null 2>&1
for servicio in postgres tienda; do
  [ -z "$(docker port "$(dc ps -q "$servicio")")" ] || fallar "$servicio publica un puerto"
done
echo "✓ Ni la base ni la tienda publican puertos"
[ "$(dc exec -T tienda id -u)" = 1000 ] || fallar "La tienda corre como root"
dc exec -T tienda sh -c 'touch /app/x' 2>/dev/null && fallar "La tienda puede cambiar su propio código"
echo "✓ Corre sin privilegios y no puede cambiar su código"
dc run --rm -T eventos
[ "$(sql 'select count(*) from productos')" -gt 0 ] || fallar "Los eventos no llegaron a la base"
echo "✓ $(sql 'select count(*) from productos') productos guardados desde eventos firmados"

paso "Caddy: HTTPS, quién entra y cabeceras"
# Cada visita sale de un contenedor con IP fija; -k porque el certificado de prueba no es público.
visita() { # visita <último número de la IP> <argumentos de curl…>
  local ip="$RED_PRUEBA.$1"
  shift
  docker run --rm --network "$RED_CADDY" --ip "$ip" curlimages/curl:8.17.0 -sk --max-time 20 \
    --resolve "$SITIO:443:$RED_PRUEBA.2" --resolve "www.$SITIO:443:$RED_PRUEBA.2" \
    --resolve "$SITIO:80:$RED_PRUEBA.2" "$@"
}
espera_estado() { # espera_estado <esperado> <descripción> <ip> <argumentos…>
  local obtenido
  obtenido="$(visita "$3" -o /dev/null -w '%{http_code}' "${@:4}")" || true
  [ "$obtenido" = "$1" ] || fallar "$2: esperaba $1 y respondió $obtenido"
  echo "✓ $2 ($1)"
}
hasta=$((SECONDS + 40))
until [ "$(visita 10 -o /dev/null -w '%{http_code}' "https://$SITIO/")" = 200 ]; do
  [ "$SECONDS" -lt "$hasta" ] || fallar "La portada no respondió por HTTPS"
  sleep 1
done
echo "✓ Portada por HTTPS"
espera_estado 308 "HTTP redirige a HTTPS" 10 "http://$SITIO/"
espera_estado 301 "www redirige al dominio" 10 "https://www.$SITIO/buscar"
espera_estado 403 "Antes de publicar, una IP de fuera no entra" 30 "https://$SITIO/"
espera_estado 403 "Ni aunque finja una permitida" 30 -H "X-Forwarded-For: $RED_PRUEBA.10" "https://$SITIO/"
espera_estado 401 "Los eventos se aceptan por su firma" 30 -X POST -d '{}' "https://$SITIO/api/eventos"
espera_estado 200 "Imágenes reducidas" 10 "https://$SITIO/_next/image?url=%2Fmarca%2Flogo-negro.png&w=256&q=75"
grep -q '"base":"ok"' <<<"$(visita 10 "https://$SITIO/api/salud")" || fallar "/api/salud no ve la base"
echo "✓ /api/salud ve la base"
cabeceras="$(visita 10 -D - -o /dev/null "https://$SITIO/")"
[ "$(grep -ci '^strict-transport-security:' <<<"$cabeceras")" = 1 ] || fallar "HSTS falta o sale repetida"
grep -qi '^strict-transport-security: max-age=31536000.\?$' <<<"$cabeceras" || fallar "HSTS distinta"
grep -qi "^content-security-policy:.*nonce-" <<<"$cabeceras" || fallar "Falta la CSP"
echo "✓ HSTS solo para este nombre, y CSP"

paso "Reconciliación nocturna"
dc exec -T caddy cat /data/caddy/pki/authorities/local/root.crt > "$entorno.ca"
chmod 644 "$entorno.ca"
dc --profile erp up -d erp-falso >/dev/null 2>&1
antes="$(sql 'select count(*) from productos where publicado')"
salida="$(dc run --rm -T reconciliar 2>/dev/null)" || fallar "La reconciliación falló: $salida"
grep -q '"informe":"registrado"' <<<"$salida" || fallar "No informó al ERP: $salida"
grep -q '"descargadas":1' <<<"$salida" || fallar "No bajó la foto: $salida"
[ "$(sql 'select count(*) from productos where publicado')" = "$((antes - 1))" ] ||
  fallar "No ocultó el producto que el ERP retiró"
echo "✓ Oculta lo que el ERP retiró e informa"
foto="$(sql "select foto_id || '-' || hash || '.jpg' from fotos_en_tienda")"
espera_estado 200 "La tienda sirve la foto que bajó la tarea" 10 "https://$SITIO/fotos/$foto"

paso "La configuración se lee al arrancar, no al construir"
grep -q '^Disallow: /$' <<<"$(visita 10 "https://$SITIO/robots.txt")" || fallar "Sin publicar, robots.txt permite indexar"
SITE_INDEXABLE=true dc up -d --wait tienda >/dev/null 2>&1
robots="$(visita 10 "https://$SITIO/robots.txt")"
grep -q "https://$SITIO/sitemap.xml" <<<"$robots" || fallar "robots.txt no lleva la dirección real: $robots"
grep -q '^Disallow: /$' <<<"$robots" && fallar "Publicada, robots.txt sigue cerrando la tienda"
echo "✓ robots.txt cambia con la configuración, con la misma imagen"
rutas="$(docker run --rm --entrypoint sh aspire-tienda/tienda:prueba -c \
  "grep -rl compilacion.invalid /app --include=*.js --include=*.json --include=*.html --include=*.body --include=*.meta || true")"
[ -z "$rutas" ] || fallar "Quedaron valores de relleno en la imagen: $rutas"
for imagen in tienda herramientas; do
  secretos="$(docker run --rm --entrypoint sh "aspire-tienda/$imagen:prueba" -c \
    "find / -xdev \( -name '.env' -o -name '.env.*' \) -not -path '*/node_modules/*' 2>/dev/null || true")"
  [ -z "$secretos" ] || fallar "La imagen $imagen lleva archivos de entorno: $secretos"
done
echo "✓ Las imágenes no llevan valores de relleno ni archivos .env"

paso "La IP del visitante"
# Lo que recibe la tienda: la IP de la conexión, no la que escribe el cliente. Un servidor de eco
# ocupa su lugar detrás del mismo Caddy.
dc stop tienda >/dev/null 2>&1
eco="$(docker run --rm -d --network "$RED_CADDY" --network-alias tienda --label com.docker.compose.project=$PROYECTO \
  --entrypoint node aspire-tienda/tienda:prueba -e \
  "require('http').createServer((q,r)=>r.end(q.headers['x-forwarded-for'])).listen(3010)")"
recibida=""
for _ in 1 2 3 4 5 6 7 8 9 10; do
  recibida="$(visita 10 -f -H 'X-Forwarded-For: 9.9.9.9' "https://$SITIO/")" && [ -n "$recibida" ] && break
  sleep 1
done
docker rm -f "$eco" >/dev/null
[ "$recibida" = "$RED_PRUEBA.10" ] || fallar "x-forwarded-for llegó como «$recibida»"
echo "✓ La tienda recibe la IP real aunque el cliente mande otra"

paso "Respaldo cifrado y restauración en una base limpia"
# Un reclamo: lo que de verdad no se puede recuperar de otro lado.
sql "insert into reclamos (numero, tipo_documento, numero_documento, nombre, domicilio, correo,
  tipo_bien, descripcion_bien, tipo, detalle, pedido_consumidor, consentimiento_en)
  values ('LR-PRUEBA', 'dni', '00000000', 'Nombre de prueba', 'Calle de prueba', 'prueba@ejemplo.pe',
  'producto', 'Zapatillas', 'reclamo', 'Detalle de prueba', 'Pedido de prueba', now())" >/dev/null
dc --profile respaldo up -d --wait s3 r2 postgres-limpio >/dev/null 2>&1
dc run --rm -T respaldo 2>/dev/null
en_bucket() { dc exec -T s3 sh -c "cd /almacen/aspire-tienda-respaldos && $1"; }
[ "$(en_bucket 'head -c 21 copias/*')" = "age-encryption.org/v1" ] || fallar "El respaldo no está cifrado"
echo "✓ Respaldo en el bucket, cifrado"
# La llave del servidor frente al bloqueo del bucket.
rechaza_bucket() {
  local salida
  salida="$(dc run --rm -T respaldo bash -c "source /usr/local/lib/almacen.sh; $2" 2>&1)" && fallar "Se pudo $1"
  grep -q ObjectLockedByBucketPolicy <<<"$salida" || fallar "Al $1 falló por otra causa: $salida"
  echo "✓ El bloqueo impide $1"
}
rechaza_bucket "borrar un respaldo" \
  'rclone deletefile "$DESTINO/copias/$(rclone lsf "$DESTINO/copias/")" --retries 1'
rechaza_bucket "sobrescribir un respaldo" \
  'echo basura > /tmp/x; rclone copyto /tmp/x "$DESTINO/copias/$(rclone lsf "$DESTINO/copias/")" --retries 1 --low-level-retries 1'

dc_limpio() { dc run --rm -T -e PGHOST=postgres-limpio restaurar restaurar "$@" 2>&1; }
sql_limpio() { dc exec -T postgres-limpio psql -U tienda -d tienda -v ON_ERROR_STOP=1 -Atc "$1"; }
falla_restaurar() { # falla_restaurar <texto esperado> <descripción> <comando…>
  local salida
  salida="$("${@:3}")" && fallar "$2: restauró"
  grep -q "$1" <<<"$salida" || fallar "$2: falló por otra causa: $salida"
  echo "✓ $2: se niega"
}
falla_restaurar "Faltan los roles" "Restaurar sin los roles" dc_limpio ultimo <<<"$llave_privada"
dc run --rm -T -e PGHOST=postgres-limpio roles >/dev/null 2>&1
falla_restaurar "no identity matched" "Restaurar con otra llave" dc_limpio ultimo <<<"$otra_llave"
# Cortado casi al final: para entonces ya se crearon tablas, que deben deshacerse.
dc run --rm -T respaldo bash -c 'source /usr/local/lib/almacen.sh
  f="$(rclone lsf "$DESTINO/copias/" | tail -n 1)"
  rclone cat "$DESTINO/copias/$f" > /tmp/f
  head -c "$(($(stat -c %s /tmp/f) * 9 / 10))" /tmp/f | rclone rcat "$DESTINO/prueba/cortado.dump.age"' 2>/dev/null
falla_restaurar "failed to decrypt" "Restaurar un archivo cortado" dc_limpio prueba/cortado.dump.age <<<"$llave_privada"
[ "$(sql_limpio "select count(*) from pg_tables where schemaname in ('public', 'drizzle')")" = 0 ] ||
  fallar "Un intento fallido dejó datos a medias"
echo "✓ Los intentos fallidos dejan la base como estaba"
dc_limpio ultimo <<<"$llave_privada" | grep '^\[restaurar\] listo' || fallar "No restauró"
falla_restaurar "base vacía" "Restaurar sobre una base con datos" dc_limpio ultimo <<<"$llave_privada"

# Las dos bases, iguales: filas de cada tabla, columnas, dueños, permisos y restricciones.
huella="
  select format('select %L, count(*), md5(coalesce(string_agg(t::text, %L order by t::text), %L)) from %I.%I t;',
    n.nspname || '.' || c.relname, ',', '', n.nspname, c.relname)
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where c.relkind = 'r' and n.nspname not in ('pg_catalog', 'information_schema') order by 1"
estructura="
  select 'secuencia', schemaname || '.' || sequencename, last_value::text from pg_sequences
  union all select 'relacion', c.oid::regclass::text, pg_get_userbyid(c.relowner) || ' ' ||
    coalesce((select string_agg(a::text, ',' order by a::text) from unnest(c.relacl) a), '')
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname not in ('pg_catalog', 'information_schema', 'pg_toast')
  union all select 'restriccion', conrelid::regclass::text || '.' || conname, pg_get_constraintdef(oid)
    from pg_constraint where conrelid <> 0 and connamespace <> 'pg_catalog'::regnamespace
      and connamespace <> 'information_schema'::regnamespace
  union all select 'indice', schemaname || '.' || indexname, indexdef from pg_indexes
    where schemaname in ('public', 'drizzle')
  union all select 'esquema', nspname, pg_get_userbyid(nspowner) || ' ' ||
    coalesce((select string_agg(a::text, ',' order by a::text) from unnest(nspacl) a), '')
    from pg_namespace where nspname not like 'pg\_%' and nspname <> 'information_schema'
  order by 1, 2, 3"
retrato() { # retrato <función sql>
  "$1" "$("$1" "$huella")"
  "$1" "$estructura"
}
retrato sql > "$entorno.original"
retrato sql_limpio > "$entorno.restaurada"
grep -q '^public.reclamos|1|' "$entorno.restaurada" || fallar "El reclamo no volvió"
diff "$entorno.original" "$entorno.restaurada" | head -20
cmp -s "$entorno.original" "$entorno.restaurada" || fallar "La base restaurada no es igual"
echo "✓ La base restaurada es idéntica, con su reclamo ($(wc -l < "$entorno.original") comprobaciones)"

if command -v systemd-analyze >/dev/null; then
  paso "Horarios"
  for timer in infra/systemd/*.timer; do
    systemd-analyze calendar "$(sed -n 's/^OnCalendar=//p' "$timer")" >/dev/null || fallar "$timer: horario inválido"
  done
  echo "✓ Los horarios son válidos"
fi

paso "Todo bien"
