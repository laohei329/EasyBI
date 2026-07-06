# 演示与日常操作

> **架构 SSOT**：[architecture.md](./architecture.md) v1.7（REST 分层、`service/query` / `service/dashboard` 子包）  
> **图表插件**：`easybi-frontend/src/plugins/charts/README.md`  
> **Flyway / 多方言**：[`easybi-server/.../db/migration/README.md`](../easybi-server/src/main/resources/db/migration/README.md)

## 1. 启动基础设施

```powershell
.\scripts\start-demo.ps1
```

（执行 Flyway 迁移 V1；需本机 MySQL，账号见 `application-dev.yml`）

**dev 登录账号**：`admin` / `admin123`、`viewer` / `viewer123`。Flyway 不插入种子用户；**dev profile** 下 `DevSeedUserBootstrap` 启动时自动补回（prod 无此行为，须自行建管理员）。

## 2. 启动应用

端口在根目录 `.env` 配置（复制自 `.env.example`）：

| 变量 | 默认 | 说明 |
|------|------|------|
| `SERVER_PORT` | 8080 | 后端 `easybi-server` |
| `FRONTEND_PORT` | 5173 | Vite dev server |
| `EASYBI_CORS_ORIGINS` | `http://localhost:5173` | 改前端端口时须同步 |

```powershell
# 推荐：加载 .env 并开两个窗口
.\scripts\start-dev.ps1

# 或手动（需已 export / $env: 上述变量）
mvn -f easybi-server/pom.xml spring-boot:run
cd easybi-frontend; npm run dev
```

## 3. 日常编辑（自用）

| 页面 | 路由 | 操作 |
|------|------|------|
| 数据集 | `/datasets` | 新建/编辑；资源「授权」 |
| 仪表盘列表 | `/dashboards` | 新建、发布（有效天数）、回收站恢复/彻底删除 |
| 仪表盘设计器 | `/dashboards/:id/design` | 拖拽布局、图表/筛选、联动、版本、Excel 导出 |
| 仪表盘查看 | `/dashboards/:id` | 查看已发布/草稿（按 ACL）；`X-Cache-Hit` 可查缓存 |
| 公开页 | `/public/dashboard/:publishToken` | 需登录；持有效链接即可查看该盘 layout、查数与筛选 field-values |
| 审计 | `/admin/audit` | 操作/查询审计（admin 角色 `audit:view`） |
| 用户/角色 | `/admin/users` · `/admin/roles` | 全局 `user:manage` / `role:manage` |

**新增图表类型**：在 `plugins/charts/` 注册 plugin 后，编辑页类型下拉会自动出现（见 README）。

## 4. 验收脚本

前后端启动后运行：

```powershell
.\scripts\acceptance-integration.ps1
```

覆盖项（节选）：

| 步骤 | 说明 |
|------|------|
| I0–I5 | 健康检查、代理、设计器、仪表盘加载/查数/筛选/preview |
| I6–I7 | 公开链接 metadata/query **未登录返回 401** |
| I8–I9 | 公开链接 query/metadata **带 JWT 成功**（token 来自已发布盘或现场 publish） |

dev 下演示盘 `dashboard-sales` 可由 `DevDemoDashboardPublishBootstrap` 自动发布；验收脚本会读取 `publishToken` 或现场调用 publish。

## 5. CI 本地复现

```bash
bash scripts/ci-build.sh

# Flyway 四方言（与 CI 一致）
METADATA_JDBC_PASSWORD=ci-test-password FLYWAY_VENDOR=mysql bash scripts/ci-flyway.sh
METADATA_JDBC_PASSWORD=ci-test-password FLYWAY_VENDOR=postgresql bash scripts/ci-flyway.sh
METADATA_JDBC_PASSWORD='CiTestPassword1!' FLYWAY_VENDOR=sqlserver bash scripts/ci-flyway.sh
METADATA_JDBC_PASSWORD=ci-test-password bash scripts/ci-oracle-init.sh
METADATA_JDBC_PASSWORD=ci-test-password FLYWAY_VENDOR=oracle bash scripts/ci-flyway.sh

# prod 栈 smoke（MySQL + Redis，见 README）
METADATA_JDBC_PASSWORD=your-password bash scripts/ci-prod-stack-smoke.sh
```

## 6. 生产部署要点

| 项 | 说明 |
|----|------|
| Profile | `SPRING_PROFILES_ACTIVE=prod`，`JWT_SECRET` / `CRYPTO_SECRET_KEY` 必填（≥32 字符） |
| Redis | **必填**（`REDIS_HOST` / `REDIS_PORT`）；查询 L2 缓存与 prod 启动校验 |
| 反代 | 配置 `EASYBI_TRUSTED_PROXIES`（CIDR 支持），限流与审计才信任 `X-Forwarded-For` |
| 元库 | 四方言 Flyway 目录自动选择；Flyway 无内置用户，部署后自行创建管理员 |
| 详细 | `application-prod.yml`、`.env.example`、`db/migration/README.md` architecture §21 |

## 7. 已知限制

- 用户/角色管理页：`/admin/users`（`user:manage`）、`/admin/roles`（`role:manage`）；dev 下另有 `DevSeedUserBootstrap` 演示账号
- 无调度订阅、PDF 全页导出、即席 SQL 工作台
- 公开链接访问须登录；持有效 `publishToken` 即可查看对应仪表盘（无需单独仪表盘 ACL，仍受 deny 规则约束）
- 演示表在元库 `easybi.demo_orders`；`application-dev.yml` 账号须能访问该库
- `sql_query` 数据集校验为黑名单，生产环境需加强
