#!/usr/bin/env bash
# Run Flyway migrations (db/migration/<vendor>/ per JDBC URL) without starting Spring Boot.
# Usage: ./scripts/init-db.sh
#        METADATA_JDBC_PASSWORD=secret ./scripts/init-db.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "${ROOT}/easybi-server"

VENDOR="${VENDOR:-auto}"
DB_HOST="${DB_HOST:-127.0.0.1}"
DATABASE="${DATABASE:-easybi}"
PASSWORD="${PASSWORD:-${METADATA_JDBC_PASSWORD:-}}"

metadata_url="${METADATA_JDBC_URL:-}"
if [[ -n "${metadata_url}" ]]; then
  case "${metadata_url}" in
    jdbc:postgresql:*|JDBC:POSTGRESQL:*) VENDOR=postgresql ;;
    jdbc:mysql:*|jdbc:mariadb:*|JDBC:MYSQL:*|JDBC:MARIADB:*) VENDOR=mysql ;;
    jdbc:oracle:*|JDBC:ORACLE:*) VENDOR=oracle ;;
    jdbc:sqlserver:*|jdbc:microsoft:sqlserver:*|JDBC:SQLSERVER:*|JDBC:MICROSOFT:SQLSERVER:*) VENDOR=sqlserver ;;
  esac
fi

if [[ "${VENDOR}" == "auto" ]]; then VENDOR=mysql; fi

case "${VENDOR}" in
  postgresql) PORT="${PORT:-5432}"; JDBC_USER="${METADATA_JDBC_USER:-postgres}" ;;
  oracle) PORT="${PORT:-1521}"; JDBC_USER="${METADATA_JDBC_USER:-easybi}" ;;
  sqlserver) PORT="${PORT:-1433}"; JDBC_USER="${METADATA_JDBC_USER:-sa}" ;;
  *) PORT="${PORT:-3306}"; JDBC_USER="${METADATA_JDBC_USER:-root}" ;;
esac

if [[ -z "${PASSWORD}" ]]; then
  echo "Set METADATA_JDBC_PASSWORD env or PASSWORD=..." >&2
  exit 1
fi

if [[ -n "${metadata_url}" ]]; then
  jdbc="${metadata_url}"
elif [[ "${VENDOR}" == "postgresql" ]]; then
  jdbc="jdbc:postgresql://${DB_HOST}:${PORT}/${DATABASE}"
elif [[ "${VENDOR}" == "oracle" ]]; then
  jdbc="jdbc:oracle:thin:@//${DB_HOST}:${PORT}/${DATABASE}"
elif [[ "${VENDOR}" == "sqlserver" ]]; then
  jdbc="jdbc:sqlserver://${DB_HOST}:${PORT};databaseName=${DATABASE};encrypt=false;trustServerCertificate=true"
else
  jdbc="jdbc:mysql://${DB_HOST}:${PORT}/${DATABASE}?useUnicode=true&characterEncoding=utf8&serverTimezone=UTC&allowPublicKeyRetrieval=true&useSSL=false"
fi

flyway_dir="${VENDOR}"
case "${VENDOR}" in
  mysql|mariadb) flyway_dir=mysql ;;
esac

echo "Flyway migrate (${VENDOR}): ${DATABASE}@${DB_HOST}:${PORT} as ${JDBC_USER}"
export FLYWAY_URL="${jdbc}"
export FLYWAY_USER="${JDBC_USER}"
export FLYWAY_PASSWORD="${PASSWORD}"
export FLYWAY_LOCATIONS="filesystem:src/main/resources/db/migration/${flyway_dir}"
mvn -q flyway:migrate "-Dflyway.locations=filesystem:src/main/resources/db/migration/${flyway_dir}"
echo "Done (${VENDOR}). dev: DevSeedUserBootstrap provides admin/viewer demo accounts."
