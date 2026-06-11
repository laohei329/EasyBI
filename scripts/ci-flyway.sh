#!/usr/bin/env bash
# CI: validate Flyway migration V1 (mysql | postgresql | sqlserver | oracle via FLYWAY_VENDOR).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VENDOR="${FLYWAY_VENDOR:-mysql}"
export METADATA_JDBC_PASSWORD="${METADATA_JDBC_PASSWORD:?Set METADATA_JDBC_PASSWORD}"

case "${VENDOR}" in
  postgresql)
    export METADATA_JDBC_URL="${METADATA_JDBC_URL:-jdbc:postgresql://127.0.0.1:5432/easybi}"
    export METADATA_JDBC_USER="${METADATA_JDBC_USER:-postgres}"
    export METADATA_JDBC_DRIVER="${METADATA_JDBC_DRIVER:-org.postgresql.Driver}"
    export VENDOR=postgresql
    ;;
  sqlserver)
    export METADATA_JDBC_PASSWORD="${METADATA_JDBC_PASSWORD:?Set METADATA_JDBC_PASSWORD}"
    export METADATA_JDBC_URL="${METADATA_JDBC_URL:-jdbc:sqlserver://127.0.0.1:1433;databaseName=easybi;encrypt=false;trustServerCertificate=true}"
    export METADATA_JDBC_USER="${METADATA_JDBC_USER:-sa}"
    export METADATA_JDBC_DRIVER="${METADATA_JDBC_DRIVER:-com.microsoft.sqlserver.jdbc.SQLServerDriver}"
    export VENDOR=sqlserver
    if command -v /opt/mssql-tools18/bin/sqlcmd >/dev/null 2>&1; then
      /opt/mssql-tools18/bin/sqlcmd -S 127.0.0.1 -U "${METADATA_JDBC_USER}" -P "${METADATA_JDBC_PASSWORD}" -C \
        -Q "IF DB_ID('easybi') IS NULL CREATE DATABASE easybi" >/dev/null
    fi
    ;;
  oracle)
    export METADATA_JDBC_URL="${METADATA_JDBC_URL:-jdbc:oracle:thin:@//127.0.0.1:1521/FREEPDB1}"
    export METADATA_JDBC_USER="${METADATA_JDBC_USER:-easybi}"
    export METADATA_JDBC_DRIVER="${METADATA_JDBC_DRIVER:-oracle.jdbc.OracleDriver}"
    export VENDOR=oracle
    ;;
  mysql|*)
    export METADATA_JDBC_URL="${METADATA_JDBC_URL:-jdbc:mysql://127.0.0.1:3306/easybi?useUnicode=true&characterEncoding=utf8&serverTimezone=UTC&allowPublicKeyRetrieval=true&useSSL=false}"
    export METADATA_JDBC_USER="${METADATA_JDBC_USER:-root}"
    export VENDOR=mysql
    ;;
esac

echo "==> Flyway migrate (${VENDOR})"
bash "${ROOT}/scripts/init-db.sh"
echo "==> Flyway OK (${VENDOR})"
