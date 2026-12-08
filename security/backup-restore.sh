#!/usr/bin/env bash
# security/backup-restore.sh
# Uji Backup & Pemulihan PostgreSQL untuk lingkungan Docker/Linux

set -euo pipefail

CONTAINER_DB="${CONTAINER_DB:-coffee_database}"
PG_USER="${POSTGRES_USER:-coffee_user}"
PG_DB="${POSTGRES_DB:-coffee_db}"
RESTORE_DB="${RESTORE_DB:-coffee_db_restore_test}"
BACKUP_DIR="./backups"
mkdir -p "$BACKUP_DIR"

TIMESTAMP=$(date -u +"%Y%m%dT%H%M%SZ")
DUMP_FILE="${BACKUP_DIR}/backup_${PG_DB}_${TIMESTAMP}.sql"

echo "[1/4] Membuat backup dari container ${CONTAINER_DB}..."
docker exec "$CONTAINER_DB" pg_dump -U "$PG_USER" -d "$PG_DB" --clean --if-exists > "$DUMP_FILE"
SHA256=$(sha256sum "$DUMP_FILE" | awk '{print $1}')
echo "Backup OK: $DUMP_FILE (SHA-256: $SHA256)"

echo "[2/4] Memulai timer pemulihan..."
START_NS=$(date +%s%N)
docker exec "$CONTAINER_DB" psql -U "$PG_USER" -d postgres -c "DROP DATABASE IF EXISTS \"$RESTORE_DB\";"
docker exec "$CONTAINER_DB" psql -U "$PG_USER" -d postgres -c "CREATE DATABASE \"$RESTORE_DB\";"

echo "[3/4] Melakukan restore ke $RESTORE_DB..."
cat "$DUMP_FILE" | docker exec -i "$CONTAINER_DB" psql -U "$PG_USER" -d "$RESTORE_DB" -v ON_ERROR_STOP=1 >/dev/null
END_NS=$(date +%s%N)
ELAPSED_MS=$(( (END_NS - START_NS) / 1000000 ))

echo "[4/4] Verifikasi jumlah tabel..."
SRC_COUNT=$(docker exec "$CONTAINER_DB" psql -U "$PG_USER" -d "$PG_DB" -t -A -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public';")
DST_COUNT=$(docker exec "$CONTAINER_DB" psql -U "$PG_USER" -d "$RESTORE_DB" -t -A -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public';")

echo "Tabel asal: $SRC_COUNT | Tabel hasil restore: $DST_COUNT"
echo "Waktu pemulihan aktual (RTO): ${ELAPSED_MS} ms"
