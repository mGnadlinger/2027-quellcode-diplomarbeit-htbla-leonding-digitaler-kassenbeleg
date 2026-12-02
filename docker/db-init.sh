#!/bin/bash
# One-shot setup, run once per container start by supervisord (see supervisord.conf).
# 1) creates the "receipt" role/database that the backend's datasource expects
# 2) waits for the backend to boot (Hibernate creates/updates the schema on startup)
# 3) (re-)applies the demo dataset (backend/src/main/resources/import.sql), so the
#    "Gärtnerei Blütenzauber" demo user described in the README is always present -
#    the script only runs in Quarkus dev mode normally, so we replay it by hand here.
set -euo pipefail

echo "[db-init] waiting for postgres..."
until pg_isready -h 127.0.0.1 -p 5432 -q; do
  sleep 1
done

su postgres -c "psql -tAc \"SELECT 1 FROM pg_roles WHERE rolname='receipt'\"" | grep -q 1 \
  || su postgres -c "psql -c \"CREATE ROLE receipt LOGIN PASSWORD 'receipt';\""

su postgres -c "psql -tAc \"SELECT 1 FROM pg_database WHERE datname='receipt'\"" | grep -q 1 \
  || su postgres -c "psql -c \"CREATE DATABASE receipt OWNER receipt;\""

echo "[db-init] waiting for backend to come up and create its schema..."
until (echo > /dev/tcp/127.0.0.1/8080) 2>/dev/null; do
  sleep 1
done
# small grace period so Hibernate finishes the schema update after the port opens
sleep 3

echo "[db-init] applying demo dataset..."
PGPASSWORD=receipt psql -h 127.0.0.1 -U receipt -d receipt -f /app/seed/import.sql
echo "[db-init] done."
