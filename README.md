# EasyBI

轻量级 BI 仪表盘：Spring Boot + React/Vite，元库 JDBC（MySQL / PostgreSQL / Oracle / SQL Server + Flyway 多方言迁移）。

**后端分层**：`easybi-common` → `easybi-metadata`（Adapter）→ `easybi-query`（QueryEngine / 缓存契约）→ `easybi-server`（含 `validation/layout|security`）。详见 [architecture.md v1.9](docs/architecture.md)。

## 前置

- JDK 17+、Node 20+、Maven（或 `./mvnw`）
- 元库 **MySQL 8**（默认）、**PostgreSQL**、**Oracle** 或 **SQL Server**：`METADATA_JDBC_*` 或 [`application-dev.yml`](easybi-server/src/main/resources/application-dev.yml)
- 可选：复制 [`.env.example`](.env.example) 为 `.env`（端口/CORS/JWT）

## 启动三步

### 1. 初始化数据库

```powershell
.\scripts\start-demo.ps1
```

等价于 Flyway 迁移 V1（含 DDL、RBAC 种子与演示数据「销售概览」）。Linux/macOS：`./scripts/init-db.sh` 或 `make init-db`。

### 2. 启动前后端

```powershell
.\scripts\start-dev.ps1
```

默认：后端 `http://localhost:8080`，前端 `http://localhost:5173`。

### 3. 登录验证

先确保后端以 **dev** profile 运行（`start-dev.ps1` 默认）；`DevSeedUserBootstrap` 会在启动时创建演示账号（Flyway 不插入种子用户）。

| 账号 | 密码 |
|------|------|
| admin | admin123 |
| viewer | viewer123 |

打开 [http://localhost:5173](http://localhost:5173) → 仪表盘「销售概览」→ 设计器 `/dashboards/dashboard-sales/design`。

可选验收（前后端已启动）：

```powershell
.\scripts\acceptance-integration.ps1
```

## 能力概览（MVP+）

- 数据源 / 数据集 / 仪表盘（拖拽设计器、版本回滚、回收站）
- 资源 ACL（仪表盘 / 数据集 / 数据源）、用户/角色管理（`/admin/users`、`/admin/roles`）、操作与查询审计（`/admin/audit`）  
  **仅系统管理员**（内置 `role-admin`）可绕过资源 ACL；其余用户须在资源上配置显式授权（deny 优先）。
- 公开发布（`publish_token` 公开链接、可选过期；layout、查数与筛选 field-values 均需登录）
- 查询 L2 缓存（Redis）：Key 含 user + dataset；失效时 bump generation 防脏写；数据源/仪表盘/ACL 变更自动 evict（见 architecture §6.7）
- **prod**：Redis 必填；反代需配置 `EASYBI_TRUSTED_PROXIES`（CIDR）

## 更多文档

| 文档 | 说明 |
|------|------|
| [docs/architecture.md](docs/architecture.md) | 架构与 API 契约（SSOT，**v1.9**） |
| [docs/demo-runbook.md](docs/demo-runbook.md) | 演示与日常编辑 |
| [docs/development-standards.md](docs/development-standards.md) | 开发规范 |
| [docs/component-audit.md](docs/component-audit.md) | 图表/布局配置校验契约 |
| [easybi-server/.../db/migration/README.md](easybi-server/src/main/resources/db/migration/README.md) | Flyway V1（多方言，DDL + 种子） |

## 测试

```bash
# 后端 + 前端单测（CI job: build）
bash scripts/ci-build.sh

# Flyway 迁移（CI jobs: flyway-mysql / flyway-postgresql / flyway-sqlserver / flyway-oracle；需对应数据库）
METADATA_JDBC_PASSWORD=your-password FLYWAY_VENDOR=mysql bash scripts/ci-flyway.sh
METADATA_JDBC_PASSWORD=your-password FLYWAY_VENDOR=postgresql bash scripts/ci-flyway.sh
METADATA_JDBC_PASSWORD='CiTestPassword1!' FLYWAY_VENDOR=sqlserver bash scripts/ci-flyway.sh
METADATA_JDBC_PASSWORD=ci-test-password bash scripts/ci-oracle-init.sh
METADATA_JDBC_PASSWORD=ci-test-password FLYWAY_VENDOR=oracle bash scripts/ci-flyway.sh

# prod 单测 smoke + 全栈 smoke（CI job: prod-smoke；需 MySQL + Redis）
bash scripts/ci-prod-smoke.sh
METADATA_JDBC_PASSWORD=your-password bash scripts/ci-prod-stack-smoke.sh
```
