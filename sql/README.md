# SQL 脚本

## 目录说明

| 路径 | 用途 |
|------|------|
| [`easybi-server/.../db/migration/`](../easybi-server/src/main/resources/db/migration/) | **Flyway SSOT**（V1 基线 / V2 RBAC 角色 / V3 演示） |
| [local-dev-mysql-setup.sql](local-dev-mysql-setup.sql) | 可选：MySQL 仅建库 |
| [oracle-create-user.sql](oracle-create-user.sql) | Oracle 元库专用用户（SYS 执行一次） |
| [examples/](examples/) | **非 EasyBI 产品代码** — 业务域参考 SQL（如对账脚本），不参与 Flyway/CI |

## 推荐：Flyway 自动迁移（日常开发）

```powershell
# .env 中设置 METADATA_JDBC_PASSWORD
.\scripts\init-db.ps1
# 或
.\scripts\start-demo.ps1
```

执行 **V1**（DDL + RBAC + 演示数据）。元库方言由 `METADATA_JDBC_URL` 决定（mysql / postgresql / oracle / sqlserver）。

从旧链升级或 Flyway checksum 冲突：

```powershell
.\scripts\reset-local-db.ps1   # MySQL / PostgreSQL / SQL Server 自动 drop+create
.\scripts\init-db.ps1
```

Oracle 重置见 `reset-local-db.ps1` 输出的手工步骤。

**dev 启动流程**：

1. `DevDatabaseBootstrap`：dev 启动前校验元库 JDBC 可连接（**不自动建库**；Oracle 需预建用户）
2. Flyway：按 vendor 跑 V1
3. `DevSeedUserBootstrap`（dev）：补演示账号 admin / viewer
4. `DevDemoDataSourceSync`：对齐 `ds-demo-mysql` 连接与 `sqlDialect`

dev 演示账号：**admin / admin123**，**viewer / viewer123**（租户 `default`，首次登录须改密）
