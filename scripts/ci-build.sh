#!/usr/bin/env bash
# EasyBI CI 构建入口 — Linux / macOS / Git Bash
#
# GitHub Actions 另跑：ci-flyway.sh（四方言 V1）、
# ci-prod-smoke.sh / ci-prod-stack-smoke.sh（prod + Redis）。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "==> Backend verify (unit tests)"
if [[ -f "./mvnw" ]]; then
  ./mvnw -B -pl easybi-server -am verify
else
  mvn -B -pl easybi-server -am verify
fi

echo "==> Frontend lint + test + build"
cd easybi-frontend
npm ci
npm run lint
npm run typecheck
npm run test
npm run build

echo "==> Done"
