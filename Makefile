# EasyBI 跨平台 Make 入口 (Linux / macOS / Git Bash / WSL)
# Windows 原生 PowerShell 请用: .\scripts\dev.ps1

ROOT := $(dir $(abspath $(lastword $(MAKEFILE_LIST))))

.PHONY: help dev init-db build

help:
	@echo "EasyBI commands:"
	@echo "  make dev      Print local dev steps (MySQL + backend + frontend)"
	@echo "  make init-db   Run Flyway migrate (METADATA_JDBC_* / scripts/init-db.sh; multi-vendor)"
	@echo "  make build    CI build (backend verify + frontend build)"

dev:
	@echo ""
	@echo "Prerequisites: metadata DB (MySQL/PG/Oracle/SQL Server); see application-dev.yml"
	@echo ""
	@echo "  1. Init DB:  make init-db   (or .\\scripts\\init-db.ps1 on Windows)"
	@echo "  2. Backend:  ./mvnw -pl easybi-server spring-boot:run  (SPRING_PROFILES_ACTIVE=dev)"
	@echo "  3. Frontend: cd easybi-frontend && npm install && npm run dev"
	@echo ""
	@echo "Demo login after dev boot (DevSeedUserBootstrap): admin/admin123, viewer/viewer123"
	@echo ""
	@echo "Windows one-shot: .\\scripts\\start-dev.ps1"

init-db:
	bash scripts/init-db.sh

build:
	bash scripts/ci-build.sh
