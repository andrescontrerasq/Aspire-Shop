#!/usr/bin/env bash
# Respaldo de la base: pg_dump → cifrado con la llave pública → bucket. Corre con tienda_respaldo
# (solo lectura). El servidor no tiene la llave privada: ni él puede abrir los respaldos.
#   copias/tienda-AAAAMMDDTHHMMSSZ.dump.age
# Nada se borra desde aquí: lo hace la regla de vencimiento del bucket. No hay copias mensuales:
# llevan datos personales y no se guardan más de lo necesario (ADR 0010).
set -euo pipefail
source /usr/local/lib/almacen.sh
: "${RESPALDO_LLAVE_PUBLICA:?}"

nombre="tienda-$(date -u +%Y%m%dT%H%M%SZ).dump.age"
archivo="/respaldo/$nombre"
trap 'rm -f "$archivo"' EXIT
# Restos cifrados de una corrida que se cortó (el disco se llenó, se reinició el servidor).
rm -f /respaldo/*.dump.age

# Primero al disco, ya cifrado, y se sube solo si terminó bien: subir al vuelo dejaría en el bucket
# un respaldo cortado, que el bloqueo no permitiría borrar.
pg_dump --format=custom --no-password | age --encrypt --recipient "$RESPALDO_LLAVE_PUBLICA" --output "$archivo"
tamano="$(stat -c %s "$archivo")"

rclone copyto "$archivo" "$DESTINO/copias/$nombre"
# Se vuelve a leer del bucket: el respaldo cuenta cuando está allá, completo.
subido="$(rclone cat "$DESTINO/copias/$nombre" | sha256sum)"
[ "$subido" = "$(sha256sum < "$archivo")" ] || {
  echo "[alerta] el respaldo $nombre no quedó igual en el bucket" >&2
  exit 1
}
echo "[respaldo] listo: copias/$nombre ($tamano bytes)."
