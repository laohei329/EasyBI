#!/usr/bin/env bash
# EasyBI 开发脚本 — Linux / macOS（本地 MySQL，无 Docker）
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cmd="${1:-help}"

case "$cmd" in
  init-db)
    bash "${ROOT}/scripts/init-db.sh"
    ;;
  start)
    echo "Start backend:  ./mvnw -pl easybi-server spring-boot:run"
    echo "Start frontend: cd easybi-frontend && npm run dev"
    ;;
  dev)
    echo "Prerequisites: metadata DB (see application-dev.yml; init via scripts/init-db.sh)"
    echo ""
    echo "  1. $0 init-db          # Flyway V1"
    echo "  2. ./mvnw -pl easybi-server spring-boot:run   # SPRING_PROFILES_ACTIVE=dev"
    echo "  3. cd easybi-frontend && npm install && npm run dev"
    echo ""
    echo "Demo login (after backend dev boot / DevSeedUserBootstrap): admin/admin123, viewer/viewer123"
    ;;
  *)
    echo "Usage: $0 {init-db|start|dev|help}"
    exit 1
    ;;
esac
