#!/bin/sh
# Roles de la base de la tienda. Se puede repetir: también cambia las claves.
#   tienda_migrador   dueño de las tablas; solo corre las migraciones
#   tienda_app        la tienda: lee y escribe filas, no cambia tablas
#   tienda_respaldo   solo lee, para el respaldo
set -eu
: "${DB_MIGRADOR_PASSWORD:?}" "${DB_APP_PASSWORD:?}" "${DB_RESPALDO_PASSWORD:?}"
# Las claves entran por variables de psql leídas del entorno: no van en los argumentos del proceso.
psql --no-password --quiet -v ON_ERROR_STOP=1 <<'SQL'
\getenv migrador DB_MIGRADOR_PASSWORD
\getenv app DB_APP_PASSWORD
\getenv respaldo DB_RESPALDO_PASSWORD
-- Que la clave no quede en el registro de PostgreSQL si algo falla.
set log_min_error_statement = panic;
select format('create role %I login', r)
  from unnest(array['tienda_migrador', 'tienda_app', 'tienda_respaldo']) r
  where not exists (select from pg_roles where rolname = r) \gexec
alter role tienda_migrador password :'migrador';
alter role tienda_app password :'app';
alter role tienda_respaldo password :'respaldo';
alter role tienda_respaldo set default_transaction_read_only = on;
grant pg_read_all_data to tienda_respaldo;

select format('revoke all on database %I from public', current_database()) \gexec
select format('grant connect on database %I to tienda_app, tienda_respaldo', current_database()) \gexec
select format('grant connect, create, temporary on database %I to tienda_migrador', current_database()) \gexec
alter schema public owner to tienda_migrador;
revoke all on schema public from public;
grant usage on schema public to tienda_app;
grant select, insert, update, delete on all tables in schema public to tienda_app;
grant usage on all sequences in schema public to tienda_app;
alter default privileges for role tienda_migrador in schema public
  grant select, insert, update, delete on tables to tienda_app;
alter default privileges for role tienda_migrador in schema public
  grant usage on sequences to tienda_app;
SQL
echo "[roles] listos."
