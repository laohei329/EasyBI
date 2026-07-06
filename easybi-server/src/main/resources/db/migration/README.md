# Flyway 迁移（按元库 JDBC 方言分目录）

| 方言目录 | 适用 JDBC URL | 迁移版本 |
|----------|---------------|----------|
| `mysql/` | `jdbc:mysql:`、`jdbc:mariadb:` | **V1**（DDL + RBAC + 演示） |
| `postgresql/` | `jdbc:postgresql:`、`jdbc:postgres:` | 同上 |
| `oracle/` | `jdbc:oracle:` | 同上（Oracle 方言 DDL） |
| `sqlserver/` | `jdbc:sqlserver:`、`jdbc:microsoft:sqlserver:` | 同上（SQL Server 方言 DDL） |

应用启动时根据 `spring.datasource.url` 自动选择 Flyway 目录（可用 `easybi.metadata.jdbc-vendor` 覆盖，须与 URL 一致）。

**架构说明**：多方言策略与 prod/dev 差异见 [docs/architecture.md](../../../../../../docs/architecture.md) §20、§21。

---

## 版本说明

| 版本 | 内容 |
|------|------|
| **V1** | 基线 schema + 默认角色（admin 含 `user:manage` / `role:manage`）+ 演示数据（`demo_orders` 含 KPI 同环比锚定数据、种子仪表盘「销售概览」**默认未发布**；含幂等取消公开 UPDATE）；`bi_resource_permission` 含 `(resource_type, resource_id, subject_type, subject_id)` 唯一索引；`bi_dashboard_version` 含 `(dashboard_id, version)` 唯一索引；`publish_token` 明文 32 hex → SHA-256 hex 幂等迁移（PostgreSQL 含 `CREATE EXTENSION IF NOT EXISTS pgcrypto`） |

`bi_query_log` 在 V1 中已包含 `row_limit`、`truncated`（原 V5 已并入 DDL）。演示图表类型为 `table`（无 `group_table` 迁移步骤）。

> **v1.12 合并说明**：原 V1～V5 已合并为单一 **V1**；`uk_dashboard_version` 与 `publish_token` 哈希迁移亦已并入 V1（无独立 V2/V3 脚本）。新库只需跑一次 V1。  
> 曾跑过旧多版本迁移、或本地 `flyway_schema_history` 含 V2/V3 的库请 `.\scripts\reset-local-db.ps1` 后重新 `.\scripts\init-db.ps1`。

### 演示账号（仅 dev）

| 账号 | 密码 | 说明 |
|------|------|------|
| admin | admin123 | Flyway 不插入；**dev** 下 `DevSeedUserBootstrap` 启动时补回 |
| viewer | viewer123 | 同上 |

**生产**：无内置管理员，须通过 SQL 或后续用户管理 API 自行创建。

**演示公开页（仅 dev）**：V1 种子仪表盘默认未发布；**dev** 下 `DevDemoDashboardPublishBootstrap` 启动时自动生成随机 `publish_token` 并发布（访问仍须登录）。**prod** 下 `ProdDemoDashboardGuard` 若检测到演示盘仍发布则自动取消发布。

---

## 生产部署

设置 `SPRING_PROFILES_ACTIVE=prod`、`EASYBI_ENV=production`，并配置：

| 变量 | 说明 |
|------|------|
| `JWT_SECRET` | ≥32 字符，非占位符 |
| `CRYPTO_SECRET_KEY` | ≥32 字符 |
| `METADATA_JDBC_*` 或 `DB_*` | 元库连接 |
| `REDIS_HOST` / `REDIS_PORT` | **必填**（查询 L2 缓存；`ProdRedisStartupValidator` 校验） |
| `EASYBI_TRUSTED_PROXIES` | 经 Nginx/Ingress 反代时配置（支持 CIDR，如 `10.0.0.0/8`） |

元库 JDBC 默认 `useSSL=true`。详见 `application-prod.yml`、根目录 `.env.example`。

**计算字段**：公式引擎当前仅保证 MySQL / PostgreSQL 语法；Oracle、SQL Server 数据源请勿使用计算字段。

---

## CI

GitHub Actions `ci.yml` 含 job：

| Job | 说明 |
|-----|------|
| `flyway-mysql` | MySQL 8 跑 V1 |
| `flyway-postgresql` | PostgreSQL 跑 V1 |
| `flyway-sqlserver` | SQL Server 跑 V1 |
| `flyway-oracle` | Oracle（`ci-oracle-init.sh` 预建用户） |
| `prod-smoke` | prod profile 单测 + MySQL/Redis 栈 smoke |

本地复现见根目录 `README.md`「测试」一节。

---

## 配置元库

```yaml
spring:
  datasource:
    url: ${METADATA_JDBC_URL}
    username: ${METADATA_JDBC_USER}
    password: ${METADATA_JDBC_PASSWORD}
    driver-class-name: ${METADATA_JDBC_DRIVER}   # 可省略，按 URL 自动推断
```

### MySQL（默认 dev）

```properties
METADATA_JDBC_URL=jdbc:mysql://localhost:3306/easybi?useUnicode=true&characterEncoding=utf8&serverTimezone=UTC&allowPublicKeyRetrieval=true&useSSL=false
METADATA_JDBC_DRIVER=com.mysql.cj.jdbc.Driver
```

### PostgreSQL

```properties
METADATA_JDBC_URL=jdbc:postgresql://localhost:5432/easybi
METADATA_JDBC_DRIVER=org.postgresql.Driver
```

### SQL Server

```properties
METADATA_JDBC_URL=jdbc:sqlserver://localhost:1433;databaseName=easybi;encrypt=false;trustServerCertificate=true
METADATA_JDBC_DRIVER=com.microsoft.sqlserver.jdbc.SQLServerDriver
METADATA_JDBC_USER=sa
```

dev 启动时会尝试在 `master` 库上 `CREATE DATABASE`（需 sa 或等效权限）。

### Oracle

```properties
METADATA_JDBC_URL=jdbc:oracle:thin:@//localhost:1521/FREEPDB1
METADATA_JDBC_DRIVER=oracle.jdbc.OracleDriver
METADATA_JDBC_USER=easybi
```

需 **预先创建用户并授权**（Flyway DDL）；dev 不会自动建库。Oracle 建库步骤见 `scripts/init-db.ps1` 提示。  
Oracle 驱动 `ojdbc11` 为 optional 依赖，打包时需包含对应 JDBC 驱动 JAR。

---

## 日常

```powershell
.\scripts\init-db.ps1
# SQL Server: .\scripts\init-db.ps1 -Vendor sqlserver -User sa -Password '***'
# Oracle: 先建用户，再 flyway 或启动应用
```

---

## 本地库升级

- 切换方言（如 MySQL → PostgreSQL）须 **新建空库**，不可复用旧 `flyway_schema_history`。
- 曾跑过旧多版本迁移或 checksum 冲突：`.\scripts\reset-local-db.ps1` 再 `.\scripts\init-db.ps1`（支持 mysql/postgresql/sqlserver；Oracle 见脚本提示）。

---

## 新增 DDL

**已发布环境只追加** `db/migration/<vendor>/V2__*.sql` 及更高版本；**勿修改**已执行 V1 的 checksum。  
当前仓库基线仅 **V1**（DDL + 演示 + 幂等数据补丁均已并入）；新环境勿再提交与 V1 重复的 V2 脚本。

---

## 生成脚本

`scripts/gen-vendor-migrations.py` 可从 PostgreSQL / MySQL 的合并 V1 生成 `oracle/`、`sqlserver/` 的 V1（含 Oracle `INSERT ALL`、SQL Server `IDENTITY_INSERT`）。生成会覆盖现有文件，提交前务必 review；已部署库勿重跑生成脚本改 V1。
