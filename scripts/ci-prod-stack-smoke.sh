#!/usr/bin/env bash
# CI: prod stack — Flyway V1 + MySQL + Spring Boot prod boot + health（无 Redis 必填，无 DevSeedUserBootstrap）。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export METADATA_JDBC_PASSWORD="${METADATA_JDBC_PASSWORD:?Set METADATA_JDBC_PASSWORD}"
export METADATA_JDBC_URL="${METADATA_JDBC_URL:-jdbc:mysql://127.0.0.1:3306/easybi?useUnicode=true&characterEncoding=utf8&serverTimezone=UTC&allowPublicKeyRetrieval=true&useSSL=false}"
export METADATA_JDBC_USER="${METADATA_JDBC_USER:-root}"
export SPRING_PROFILES_ACTIVE=prod
export JWT_SECRET="${JWT_SECRET:-01234567890123456789012345678901}"
export CRYPTO_SECRET_KEY="${CRYPTO_SECRET_KEY:-012345678901234567890123456789012}"
export EASYBI_TRUSTED_PROXIES="${EASYBI_TRUSTED_PROXIES:-127.0.0.1,::1}"

echo "==> Flyway migrate (MySQL)"
bash "${ROOT}/scripts/ci-flyway.sh"

echo "==> Build backend"
cd "${ROOT}"
if [[ -f "./mvnw" ]]; then
  ./mvnw -B -pl easybi-server -am -DskipTests package -q
else
  mvn -B -pl easybi-server -am -DskipTests package -q
fi

echo "==> Start backend (prod profile)"
if [[ -f "./mvnw" ]]; then
  ./mvnw -B -pl easybi-server spring-boot:run -Dspring-boot.run.profiles=prod &
else
  mvn -B -pl easybi-server spring-boot:run -Dspring-boot.run.profiles=prod &
fi
BACKEND_PID=$!

cleanup() {
  kill "${BACKEND_PID}" 2>/dev/null || true
}
trap cleanup EXIT

echo "==> Wait for prod health"
for i in $(seq 1 90); do
  if curl -sf "http://127.0.0.1:8080/actuator/health" >/dev/null \
     && curl -sf "http://127.0.0.1:8080/api/v1/health" >/dev/null; then
    echo "==> Prod stack smoke OK"
    exit 0
  fi
  if [[ "${i}" -eq 90 ]]; then
    echo "Prod backend failed to start" >&2
    exit 1
  fi
  sleep 2
done
