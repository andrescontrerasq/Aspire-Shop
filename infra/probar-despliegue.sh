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
ENV
ruta_entorno="$entorno"
command -v cygpath >/dev/null && ruta_entorno="$(cygpath -m "$entorno")"

dc() {
  docker compose -p "$PROYECTO" --env-file "$ruta_entorno" \
    -f infra/docker-compose.prod.yml -f infra/docker-compose.prueba.yml "$@"
}
borrar() {
  dc --profile tareas down -v --remove-orphans >/dev/null 2>&1 || true
  docker network rm "$RED_CADDY" >/dev/null 2>&1 || true
}
limpiar() {
  codigo=$?
  if [ "$codigo" -ne 0 ]; then dc logs --tail 40 || true; fi
  if [ "${CONSERVAR:-}" = 1 ]; then
    echo "Encendido (proyecto $PROYECTO) en https://$SITIO:${PUERTO_PRUEBA:-8444}. Claves en $entorno"
  else
    borrar
    rm -f "$entorno"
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

paso "Todo bien"
