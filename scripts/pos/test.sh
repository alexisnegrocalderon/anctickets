#!/usr/bin/env bash
# Prueba la caja en un Postgres temporal. No toca Supabase. Con argumentos, corre eso en vez de las pruebas.
set -euo pipefail
cd "$(dirname "$0")/../.."
BIN="$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)"
DIR="$(mktemp -d)"
RUN=(); if [ "$(id -u)" = 0 ]; then chown postgres "$DIR"; RUN=(runuser -u postgres --); fi
trap '"${RUN[@]}" "$BIN/pg_ctl" -D "$DIR/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
"${RUN[@]}" "$BIN/initdb" -D "$DIR/data" -U postgres -A trust >/dev/null
"${RUN[@]}" "$BIN/pg_ctl" -D "$DIR/data" -o "-k $DIR -c listen_addresses=''" -w start >/dev/null
sql() { psql -h "$DIR" -U postgres -v ON_ERROR_STOP=1 -q "$@"; }
sql -f scripts/pos/base-de-prueba.sql
sql -f supabase/migrations/0019_caja.sql
sql -f supabase/migrations/0020_boletas.sql
sql -c 'alter role pos_server login'
export POS_TEST_DIR="$DIR"
if [ $# -gt 0 ]; then "$@"; exit; fi
npx vitest run src/lib/pos
