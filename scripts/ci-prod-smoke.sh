#!/usr/bin/env bash
# CI: prod profile smoke — secret validation unit tests.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "${ROOT}"

export SPRING_PROFILES_ACTIVE=prod
export JWT_SECRET="01234567890123456789012345678901"
export CRYPTO_SECRET_KEY="012345678901234567890123456789012"

echo "==> Prod smoke tests"
if [[ -f "./mvnw" ]]; then
  ./mvnw -B -pl easybi-server -am test \
    -Dsurefire.failIfNoSpecifiedTests=false \
    -Dtest=ProdSecretsEnvironmentPostProcessorTest,ClientIpResolverTest
else
  mvn -B -pl easybi-server -am test \
    -Dsurefire.failIfNoSpecifiedTests=false \
    -Dtest=ProdSecretsEnvironmentPostProcessorTest,ClientIpResolverTest
fi
echo "==> Prod smoke OK"
