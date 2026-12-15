#!/usr/bin/env bash
# Runs supabase/tests/deskhq.sql against the linked project. The SQL always
# rolls back, so nothing is left behind.
set -euo pipefail
cd "$(dirname "$0")/.."
set -a; source .env.local; set +a
url="$(sed "s#postgres\.[a-z]*@#&#" supabase/.temp/pooler-url)"
PGPASSWORD="$SUPABASE_DB_PASSWORD" psql "$url" -X -q -f supabase/tests/deskhq.sql
