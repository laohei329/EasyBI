# EasyBI 开发规范

> **版本**: v1.9  
> **日期**: 2026-07-04  
> **适用范围**: 全体贡献者  
> **设计 SSOT**: [architecture.md](./architecture.md) — 架构冲突时以架构文档为准  
> **变更**: v1.9 对齐 architecture v1.9：Controller manage 写进门、subjects AOP、QueryCacheCoherency、ActiveAccessToken TTL

---

## 目录

1. [总则](#一总则)
2. [工程结构](#二工程结构)
3. [Git 与协作](#三git-与协作)
4. [后端规范 (Java / Spring Boot)](#四后端规范-java--spring-boot)
5. [前端规范 (React / TypeScript)](#五前端规范-react--typescript)
6. [API 与契约](#六api-与契约)
7. [数据库与 Flyway](#七数据库与-flyway)
8. [QueryEngine 与 ChartConfig](#八queryengine-与-chartconfig)
9. [测试要求](#九测试要求)
10. [安全与配置](#十安全与配置)
11. [Code Review 检查清单](#十一code-review-检查清单)
12. [Phase 边界与当前能力](#十二phase-边界与当前能力)

---

## 一、总则

### 1.1 设计原则

| 原则 | 说明 |
|------|------|
| **SSOT** | 布局 → `layout_config`；图表业务 → `bi_chart.config`；类型 → `chart_type` |
| **契约优先** | 改 API / DDL / TS 类型时，同步更新 architecture.md 对应章节 |
| **Phase 边界** | 不在 Phase 1 实现 Phase 2+ 能力；可留接口/占位，不写半成品 |
| **最小 diff** | 单次 PR 聚焦一个能力域，避免「顺手重构」 |
| **跨平台** | 禁止硬编码 `C:\` 或 `\` 路径；脚本需 Win / Linux / macOS 可用 |

### 1.2 技术栈锁定 (Phase 1)

| 层 | 选型 | 版本 | Phase 1 范围 |
|----|------|------|--------------|
| 后端 | Spring Boot + MyBatis-Plus | 3.3.x / JDK 17 | ✅ |
| 安全 | Spring Security + JWT | — | ✅ |
| 前端 | React + TypeScript + Vite | 18 / 5.x | ✅ |
| UI | Ant Design | 5.x | ✅ |
| 图表 | ECharts | 5.x | ✅ |
| 状态 | Zustand + TanStack Query | — | ✅ |
| 元库 | MySQL + Flyway | 8.0 | ✅ |
| 缓存 L2 | Redis | 7 | ✅ 查询结果 |
| 缓存 L1 | TanStack Query | — | ✅ 浏览器 |
| 缓存 L3 | Caffeine | — | ✅ 元数据本地缓存（`MetadataCacheService`） |
| 构建 | Maven Wrapper + npm | — | 根目录 `./mvnw` |

**已实现（超出原 Phase 1 清单）**：`bi_resource_permission` 资源 ACL、操作/查询审计、`join_model`/union、Excel 导出、公开发布与行级 `data_scope`、仪表盘回收站。

**仍未引入**：MinIO、Spring Cloud Gateway、Kafka、用户/角色 CRUD API、调度订阅、全页 PDF 导出。

### 1.3 依赖落地清单（开工首个 PR）

> 规范中的库在合并业务代码前必须先进入仓库。

**后端 `easybi-server/pom.xml`（或父 POM）：**

- `mybatis-plus-spring-boot3-starter`
- `spring-boot-starter-security`
- JWT 库（如 `jjwt` 或 `nimbus-jose-jwt`）
- `mysql-connector-j`（元数据库 + 外部 MySQL 数据源）
- `postgresql`（**仅**外部 PostgreSQL 数据源 JDBC，Week 2 适配器）

**后端 `easybi-common`（首批类）：**

- `R<T>`、`BizException`、`GlobalExceptionHandler`（或在 server）

**前端 `easybi-frontend/package.json`：**

- `antd`、`echarts`、`axios`
- `zustand`、`@tanstack/react-query`
- `react-router-dom`

**PR 编号建议**：`chore/bootstrap-deps`（对应计划 P1-023～P1-026）

---

## 二、工程结构

```
EasyBI/                          # Monorepo 根 — 所有命令在此执行
├── easybi-common/               # 常量、枚举、R<T>、异常、工具
├── easybi-metadata/             # Adapter、ConnectionPoolManager（无 Web）
├── easybi-query/                # QueryEngine、ChartSQLBuilder、QueryCache 契约（无 Web）
├── easybi-server/               # Controller / Service / Mapper / validation / 配置
│   └── service/query/           # 查询子服务（ChartQuery、DashboardQuery、Published…）
│   └── service/dashboard/       # 仪表盘子服务（Crud/Publish/Trash/Version + Support）
├── easybi-frontend/src/
│   ├── api/                     # 接口封装 + request 拦截器
│   ├── types/                   # 与后端契约一致的 TS 类型
│   ├── pages/                   # 路由页面
│   ├── layouts/                 # Ant Design 布局壳
│   ├── stores/                  # Zustand（设计器见 stores/dashboard/ 分片）
│   ├── plugins/charts/          # ChartPlugin 注册表（见 §5.2、插件 README）
│   │   ├── registry.ts          # listChartPlugins / getChartPlugin
│   │   ├── ChartEditorPanel.tsx # 编辑页维度/度量表单
│   │   └── *Plugin.ts           # 每类型：View + defaultConfig + editor
│   └── components/
└── docs/
```

**依赖方向（禁止反向）：**

```
easybi-server → easybi-query → easybi-metadata → easybi-common
easybi-frontend → (HTTP) → easybi-server
```

- `easybi-query` / `easybi-metadata` **不得**依赖 `spring-boot-starter-web`；由 server 侧 `@Configuration` 装配（如 `CoreBeansConfiguration`），**不使用** `@Component` 扫描
- 业务 SQL 生成、适配器、缓存逻辑放在 **query/metadata**；HTTP 编排在 **server**；仪表盘 layout/security 校验在 **server.validation**

---

## 三、Git 与协作

### 3.1 分支模型

```
main          ← 可发布稳定线，受保护
develop       ← 集成分支（可选，小团队可直接 main + feature）
feature/*     ← 功能：feature/query-engine
fix/*         ← 缺陷：fix/dashboard-save-409
chore/*       ← 工具/文档：chore/ci-workflow
```

### 3.2 提交信息

格式：`<type>(<scope>): <subject>`

| type | 用途 |
|------|------|
| feat | 新功能 |
| fix | 缺陷修复 |
| refactor | 重构（无行为变化） |
| docs | 文档 |
| test | 测试 |
| chore | 构建/脚本 |

**规则**：subject 用中文或英文均可，同一仓库内保持一致；一行不超过 72 字。

### 3.3 Pull Request

- 标题与 commit 风格一致
- 描述包含：**背景**、**变更摘要**、**测试方式**
- 关联 architecture 章节（如有契约变更）
- 合并前：`./mvnw -pl easybi-server -am verify` + `cd easybi-frontend && npm run build` 通过
- 单次 PR 建议 **< 500 行** 有效变更（不含 lock 文件）

---

## 四、后端规范 (Java / Spring Boot)

### 4.1 包与命名

```
com.easybi.common.result          # R<T>
com.easybi.common.exception       # BizException
com.easybi.server.controller      # *Controller
com.easybi.server.service         # *Service / *ServiceImpl
com.easybi.server.mapper          # *Mapper (MyBatis-Plus)
com.easybi.server.entity          # BiDashboard（映射 bi_dashboard）
com.easybi.server.dto             # 请求/响应 DTO（camelCase）
com.easybi.query             # QueryEngine, ChartSQLBuilder, ...
```

- 类名：`PascalCase`；方法/字段：`camelCase`
- 表实体：`BiXxx`；`@TableField` 映射 snake_case 列名
- REST 路径：复数名词 `/api/v1/dashboards`，禁止动词路径

### 4.2 统一响应体

```java
// easybi-common — 首个业务 PR 前落地
public record R<T>(int code, String message, T data) {
    public static <T> R<T> ok(T data) { return new R<>(0, "ok", data); }
    public static <T> R<T> fail(int code, String message) { return new R<>(code, message, null); }
}
```

- 成功：`code = 0`
- 业务错误：HTTP 4xx/5xx + body.code
- 409：仪表盘 `version` 乐观锁冲突

### 4.3 分层职责

| 层 | 职责 | 禁止 |
|----|------|------|
| Controller | 参数校验、鉴权注解、调用 Service | 直接写 SQL |
| Service | 事务、编排、DTO 转换 | 拼接 Chart SQL |
| core/query | SQL 生成、权限占位、缓存 Key | 依赖 HttpServletRequest |
| Mapper | CRUD | 复杂跨表业务 |

### 4.4 异常处理

- 业务异常：`BizException(code, message)` → `@RestControllerAdvice` 统一转 R
- 外部数据源失败：`DataSourceQueryException`，**禁止**向前端暴露 JDBC 堆栈
- 日志：密码、token、`config` 明文不得打印

### 4.5 配置

- 环境变量优先于 yml：`DB_HOST`、`REDIS_HOST` 等见 `.env.example`
- profile：`dev`（本地）、`prod`（Compose/K8s）
- 密钥：`CRYPTO_SECRET_KEY` → `SensitiveEncryptor`（AES-256-GCM）加密数据源密码

### 4.6 JSON 命名约定

| 层 | 风格 | 示例 |
|----|------|------|
| 数据库列 | snake_case | `layout_config`, `chart_type` |
| Java 实体字段 | camelCase | `layoutConfig`, `chartType` |
| API 请求/响应 | camelCase | `layoutConfig`, `widgetId` |
| JSON 列内部 | camelCase（与 ChartConfig TS 一致） | `chartType`, `field_id` 见 architecture 5.x |

- Jackson：`spring.jackson.property-naming-strategy` 保持默认 camelCase
- MyBatis-Plus：开启 map-underscore-to-camel-case

### 4.7 代码注释

| 范围 | 要求 | 示例 |
|------|------|------|
| 公共类 / 接口 | 类级 JavaDoc：职责、对应表或 API、Phase 边界 | `/** 映射 bi_user，元数据库 MySQL */` |
| public 方法 | 简述用途；非 obvious 的参数/返回值说明 | `/** 签发 Access Token，默认 30 分钟 */` |
| 配置 / 安全 | 说明白名单、环境差异、关键默认值 | Security 白名单路径 |
| 实体字段 | 非 obvious 字段加行注释（JSON 列、枚举含义） | `permissions` JSON 字符串 |
| core 引擎 | 管道顺序、空实现原因 | PermissionGuard Phase 1 占位 |

**禁止**：

- 复述代码字面意思（`// 获取用户`）
- 大段注释掉的废弃代码（应删除）
- 日志/注释中出现密码、token、数据源明文 config

**DTO / Record**：类级 JavaDoc 说明 API 契约；校验规则用 `@NotBlank` 等注解表达，不必重复注释。

### 4.8 编译与路径参数

- 根 `pom.xml` 的 `maven-compiler-plugin` 必须开启 `<parameters>true</parameters>`，否则 Spring 无法绑定 `@PathVariable Long id`（表现为 **400**）。
- 推荐显式命名：`@PathVariable("id") Long id`，与 OpenAPI/前端路径一致。

---

## 五、前端规范 (React / TypeScript)

### 5.1 目录约定

| 目录 | 内容 |
|------|------|
| `layouts/AppLayout.tsx` | 侧边栏 + 顶栏（Ant Design Layout） |
| `pages/login/` | 登录页 |
| `pages/datasource/` | 数据源管理 |
| `pages/dataset/` | 数据集管理 |
| `pages/dashboard/` | 列表、查看（`DashboardViewerPage`）、拖拽设计器（`DashboardDesignerPage`） |
| `types/chart.ts` | `ChartConfig` — 与 architecture 5.x 一致 |
| `types/dashboard.ts` | `LayoutConfig`、`DashboardWidget` |
| `plugins/charts/` | 每种 chart_type 一个 `ChartPlugin`（`View` + `defaultConfig` + `editor`） |
| `pages/dashboard/DashboardDesignerPage.tsx` | 仪表盘拖拽设计器（布局、图表、筛选、联动） |
| `pages/dashboard/designer/` | 设计器子面板（组件库、配置、主题、版本历史等） |
| `pages/dataset/DatasetPage.tsx` | 数据集新建/编辑 |
| `api/request.ts` | Axios + JWT 拦截器 |
| `api/auth.ts` | 登录、刷新、`fetchSession` |
| `api/permission.ts` | 资源 ACL + `fetchAclSubjects` |
| `constants/permissions.ts` | 与后端 `Permissions.java` 字符串一致 |

### 5.2 组件规范

- 函数组件 + Hooks；禁止 class 组件
- 样式：Phase 1 **统一 Ant Design** + token，不混用多套 CSS 方案
- 图表渲染：**必须**经 `getChartPlugin(type).View`；ECharts 类在 plugin 内 `buildOption`
- 禁止在 `ChartWidget` 内对 `chartType` 写 `if/else` 分支（table/kpi 亦走插件）

### 5.3 状态管理（按 Phase 区分）

| 数据 | Phase 1 | Phase 2+（当前） |
|------|---------|------------------|
| 服务端列表/详情 | TanStack Query | 同左 |
| 登录态 | Zustand `useAuthStore` + localStorage | 同左 |
| 设计器 layout / 联动 | — | Zustand `useDashboardStore`（`stores/dashboard/*` 分片：layout/widget/interaction/session；undo/redo、dirty、Tab、筛选、联动） |
| Viewer 仪表盘数据 | TanStack Query + 本地 widget 映射 | 同左 |

**前端路由（仪表盘）：**

| 路径 | 页面 |
|------|------|
| `/datasources` | 数据源管理 |
| `/datasets` | 数据集管理（含编辑） |
| `/dashboards` | 仪表盘列表（含新建） |
| `/dashboards/:id` | 查看（`DashboardViewerPage`） |
| `/dashboards/:id/design` | 拖拽设计器（`DashboardDesignerPage`，需资源 edit ACL） |
| `/dashboards/:id/edit` | **兼容重定向** → `/dashboards/:id/design`（`App.tsx` `RedirectEditToDesign`） |

> **说明**：Phase 3.8 已删除 `DashboardEditPage.tsx`（旧表单编辑）；编辑统一在设计器完成。

### 5.4 请求规范

- **Phase 1**：DashboardViewer 直查 `POST /query/dashboard/:id`，无需 debounce
- **Phase 2** 设计器预览：`debounce 500ms` + `AbortController`
- 开发环境：Vite proxy `/api` → `localhost:${SERVER_PORT}`（根目录 `.env`）
- 禁止 `any`；JSON 列对应 TS 用 `Record<string, unknown>`

### 5.5 代码注释

- 每个 `pages/`、`layouts/`、`stores/`、`api/` 文件顶部用块注释说明职责
- 复杂副作用（401 跳转、token 持久化）在实现处一行注释
- 组件 props 若类型已自解释，不必逐字段注释

---

## 六、API 与契约

**完整清单见** architecture.md **8.3 节**。

### 6.1 GET `/api/v1/dashboards/:id`

响应含 `layoutConfig` + `charts[]`（非 `widgets[]` 扁平结构）。

### 6.2 POST + PUT `/api/v1/dashboards`

- **POST**：创建仪表盘（返回 id + version=1）
- **PUT**：全量保存，body 必含 `version`；成功返回新 version；冲突 **409**
- filter/text Widget **仅**在 `layoutConfig.widgets`

### 6.3 查询

- 单图：`POST /api/v1/query/chart`，body **仅** `{ "chartId": "..." }`（config 从 `bi_chart` 加载，禁止客户端注入）
- 批量：`POST /api/v1/query/dashboard/:id`（需 `dashboard:view`）
  - 认证态与公开链接盘批量查询：单图失败时该项带 `error` 字段，**不**以整批 4xx/5xx 失败；其余图表照常返回
- 发布 / 轮换：`POST .../publish`、`POST .../publish-token/rotate`，body 可选 `expiresInDays`
- 取消发布：`POST .../unpublish` 清空 token 并下线公开链接
- 公开链接：`GET/POST /api/v1/public/dashboards/:publishToken`（含 `/query`、field-values）均需 JWT；metadata/查数/WS 经 `requirePublishedView`（持 token 可访问该盘，仍 respect deny ACL）；单图 dataset/datasource 经 publish-link ACL（`PublishedDashboardQueryService` / `ChartQueryExecutor`）
  - Service 入口：`requirePublishedMetadataAccess`（metadata）、`queryPublishedDashboard`（查数，内部复用 `queryDashboardWithLayout`）、`listFieldValuesForPublishedDashboard`（筛选字段值，经 `DashboardFilterFieldPolicy` 白名单）
  - field-values：`GET .../datasets/:datasetId/fields/:fieldName/values`；前端 `queryKeys.publicFieldValues(...)`
  - 前端 `/public/dashboard/:token` 未登录时引导登录
- 查询 L2 缓存失效：见 architecture §6.7（含 **QueryCacheCoherency generation**）；数据源 update/delete、`DashboardCrudService` 变更、ACL/`data_scope` 变更均须触发 `QueryCacheInvalidator` 对应方法
- 权限管理页保存 ACL / 用户 / 角色后：前端 `forceSyncSession()` + `invalidatePermissionAdminQueries`（含 `dashboard-query`、`designer-batch`、`datasets`）
- **写接口进门（方案 A 双层）**：edit 类（`PUT /dashboards/:id`、`PATCH .../layout`、`PUT /datasets/:id`、`PUT /datasources/:id`）Controller 仍为 `*:view`，Service 强制 edit ACL；**manage 类**（publish/unpublish/rollback/trash/delete 等）Controller 要求全局 `*:manage`，Service 仍校验资源 manage ACL — 详见 architecture §10.5
- `GET /permissions/subjects`：`@RequireAclSubjectsList` → `AclDirectoryService.requireListSubjectsAccess`（带 `resourceId` 时须资源 manage ACL，不能仅用全局 manage）
- 读接口需 `datasource:view` / `dataset:view` / `dashboard:view`

### 6.4 变更流程

1. 更新 `architecture.md` 8.3  
2. 更新 `easybi-frontend/src/types/`  
3. 更新后端 DTO + 测试  

---

## 七、数据库与 Flyway

Flyway **V1**（四方言目录 `mysql/`、`postgresql/`、`oracle/`、`sqlserver/`；单文件含 DDL + 租户/角色种子 + 演示数据，**不插入用户**；dev 由 `DevSeedUserBootstrap` 补演示账号）。已发布环境的 V1 **不得改 checksum**；新 DDL 从 **V2** 起追加下一版本号。

### 7.1 脚本位置

```
easybi-server/src/main/resources/db/migration/<vendor>/
└── V1__baseline_schema.sql   # DDL + RBAC 种子 + 演示数据
```

业务表由 **Flyway**（应用启动）初始化，不使用数据库容器 init 脚本挂载。

### 7.2 命名与规则

- 文件名：`V{序号}__{snake_case描述}.sql`
- 已发布脚本**不可修改**；修正只能新增版本
- V1 基线表**不含** `tenant_id`；新增业务表与 `db/migration/README.md` 保持一致

### 7.3 删除策略

| 表 | Phase 1 策略 |
|----|-------------|
| `bi_data_source` | 软删除 `deleted_at` |
| `bi_dashboard` | 软删除 `deleted_at` |
| `bi_dataset` | **硬删除**（architecture 3.2 无 deleted_at；Phase 2 可补列） |

---

## 八、QueryEngine 与 ChartConfig

### 8.1 管道顺序（不可打乱）

```
L2 Cache(Redis) → PermissionGuard(data_scope) → SemanticResolver → ChartSQLBuilder
→ SQLDialectResolver → SQLInjectionGuard → Execute → Transform → Write L2
```

元数据列表优先走 Caffeine L3（`MetadataCacheService`），未命中再查库；查询结果仍走 Redis L2。

### 8.2 ChartConfig

- DB 权威类型：`bi_chart.chart_type`
- 保存时校验：`config.chartType === chart_type`
- **不含 linkage**（仅存 layout_config）

### 8.3 Phase 1 图表配置方式

> 有**表单级**字段映射，无 **拖拽设计器**（Phase 2）。

- **查看**：`ChartWidget` → `getChartPlugin(type).View`
- **编辑**：`ChartEditorPanel` 按 `plugin.editor` 显示维度/度量（KPI 仅度量）
- **保存**：`PUT /dashboards/:id` 写入 `bi_chart.config`；`layout.widgets` 由 `syncLayoutWidgets` 自动同步
- **扩展新类型**：见 `easybi-frontend/src/plugins/charts/README.md`（注册 + 后端 `ChartSQLBuilder`）

---

## 九、测试要求

### 9.1 Phase 1 最低标准

| 类型 | 范围 | 时机 | 工具 |
|------|------|------|------|
| 单元测试 | ChartSQLBuilder、SemanticResolver | Week 3+ | JUnit 5 |
| 单元测试 | Auth、Dashboard、Query 校验 | Mockito / `@WebMvcTest` | 本地 MySQL 可选用于手工验收 |
| 前端 | ChartPlugin `defaultConfig` / `View` | Week 5（可选） | Vitest |
| 手工 | 演示脚本 7 步 | Week 6 / 5 | — |

### 9.2 强制覆盖

- QueryEngine 管道（至少 1 条 bar 图端到端）
- Dashboard PUT 乐观锁 409
- JWT 未登录 401

### 9.3 本地验证

```bash
./mvnw -pl easybi-server -am verify
cd easybi-frontend && npm run build
bash scripts/ci-build.sh

# CI 另跑 Flyway（MySQL + PostgreSQL + SQL Server + Oracle）
METADATA_JDBC_PASSWORD=... FLYWAY_VENDOR=mysql bash scripts/ci-flyway.sh
```

---

## 十、安全与配置

| 项 | Phase 1 要求 |
|----|-------------|
| 认证 | HttpOnly Cookie 会话；Access **30min** + Refresh **7d**；Access 含 jti，登出/改密/重登后旧 Access 失效（`ActiveAccessTokenService`：有 Redis 跨实例；无 Redis 进程内 Map + TTL，**不强制** JTI 用 Redis） |
| 会话同步 | 前端 `useAuthStore.syncSession`：路由切换时拉 `/auth/session` 刷新权限；**60s TTL 节流**（`SYNC_SESSION_TTL_MS`），403 时 `forceSyncSession` 忽略 TTL；`hydrate` / refresh 均失败时**强制登出**（不信任 localStorage 权限） |
| CSRF | Double Submit Cookie（`XSRF-TOKEN` + `X-XSRF-TOKEN`）；login/refresh/public 除外；prod Cookie `SameSite=Strict` |
| 白名单 | `/api/v1/auth/**`、`/api/v1/health`、`/actuator/health`、`/api/v1/public/**` |
| 生效时机 | **Week 1 末**起业务 API 默认需登录（见开发计划） |
| 角色 | `admin`（读写）、`viewer`（只读）；**资源 ACL** 见 §12.1（`bi_resource_permission` + `ResourceAccessService`） |
| 数据源密码 | AES-256-GCM（`SensitiveEncryptor`） |
| SQL | schema_snapshot 白名单 + 强制 LIMIT |
| CORS | dev：`EASYBI_CORS_ORIGINS`（默认 `http://localhost:5173`） |
| 限流 | `RequestRateLimiter`：login / public-query / public-metadata / ws-handshake；**prod 有 Redis 时跨实例共享**；dev 无 Redis 时回退进程内 `ConcurrentHashMap`（单 JVM 有效，与 prod 行为不同） |
| WS 多实例 | 默认 Simple Broker；生产多副本见 [websocket-relay-runbook.md](./websocket-relay-runbook.md) |
| 密钥 | Compose/生产须设 `JWT_SECRET`、`CRYPTO_SECRET_KEY`（见 `.env.example`） |

---

## 十一、Code Review 检查清单

- [ ] 公共类 / 模块是否有符合 §4.7 / §5.5 的注释？
- [ ] 是否超出 Phase 1 范围？
- [ ] API/类型/**DDL** 是否与 architecture 一致？
- [ ] layout 是否只写 `layout_config`？
- [ ] 查询是否走 QueryEngine？
- [ ] Flyway 是否新增版本（未改旧脚本）？
- [ ] 密钥/密码是否 hardcode？Compose 是否注入 `JWT_SECRET`？
- [ ] Health / 业务 API 是否均返回 `R<T>`（code=0 成功）？
- [ ] 核心路径是否有测试？
- [ ] 依赖是否已在 pom/package.json 声明？

---

## 十二、Phase 边界与当前能力

> **v1.7 说明**：下列「已实现」项曾在 v1.0–v1.5 标为 Phase 2+ 禁止，现已在代码中落地；本节区分 **当前能力** 与 **仍未实现** 的 Phase 边界，避免文档与仓库漂移。

### 12.1 已实现（勿再标为「禁止」）

| 能力 | 说明 | 关键路径 |
|------|------|----------|
| 导入/导出 | 图表 Excel 同步/异步 + 任务下载 | `ExportController` / `ExportService` |
| `join_model` / `union` | 数据集类型 + `SemanticResolver` | `DatasetService` / `BaseSqlResolver` |
| `sql_query` | 单条 SELECT + 词边界校验 | `SqlQueryValidator` |
| 资源 ACL | `bi_resource_permission` + 管理 UI | `ResourceAccessService` / `ResourceAclDrawer` |
| 公开链接盘 | `publish_token` + metadata/查数/field-values（均需登录） | `PublicDashboardController` / `PublicQueryController` / `PublishedDashboardQueryService` / `DashboardFilterFieldPolicy` |
| 用户/角色管理 | `user:manage` / `role:manage` CRUD 页 | `/admin/users`、`/admin/roles`；`UserController` / `RoleController` |
| Redis L2 | 查询结果缓存 + prod 必填；Key `easybi:query:u:{userId}:ds:{datasetId}:{hash}`；put 前 `QueryCacheCoherency.stillValid` | `RedisQueryCache` / `QueryCacheInvalidator` / `QueryCacheCoherencyService` |
| WebSocket | STOMP 进程内 broker；多实例可选 relay | `WebSocketConfig` / `docs/websocket-relay-runbook.md` |
| 布局联动 | layout `linkageOutput`（非 ChartConfig.linkage） | `LayoutConfigValidator` |

### 12.2 仍为 Phase 2+（勿半成品接入）

| 未实现 | 替代 / 备注 |
|--------|-------------|
| MinIO / 对象存储上传 | 导出暂存本地路径；Phase 2 OSS |
| Caffeine L3 元数据缓存 | ✅ `MetadataCacheService`（schemas/tables/columns） |
| 拖拽式字段映射设计器 | `ChartEditorPanel` 表单（`react-grid-layout` 画布拖拽已实现） |
| ChartConfig 级 linkage | 使用 layout widget linkage |
| Redis Stream 异步导出队列 | 当前 `@Async` + DB 任务表 |

### 12.3 安全与运维约束（长期有效）

- prod 禁用种子口令登录（`SeedCredentials` + `AuthService.login`）
- prod 必填 Redis（`ProdRedisStartupValidator`）
- 外部 URL（web/image widget）禁止内网/localhost（`UrlSecurityValidator`）
- 查询并发：进程内 Semaphore；**有 Redis 时** `QueryConcurrencyLimiter` Lua 原子 acquire（见 §10）

---

## 附录：常用命令

```bash
make dev
./scripts/init-db.ps1   # Windows: .\scripts\init-db.ps1
./mvnw -pl easybi-server spring-boot:run -Dspring-boot.run.profiles=dev
cd easybi-frontend && npm run dev
```

Windows：`.\scripts\dev.ps1 start`、`.\mvnw.cmd ...`

---

## 修订记录

| 版本 | 变更 |
|------|------|
| v1.0 | 初版 |
| v1.2 | 元数据库 MySQL 8；JSON 列命名 |
| v1.6 | 对齐 architecture v1.7 模块拆分；§10 限流/WS |
| v1.7 | §12 重写为「已实现 vs Phase 2+ 边界」；对齐 sql_query/union/ACL/export/publish |
| v1.8 | §10/§8.1 对齐 ACL 与 PermissionGuard；SqlQueryValidator 扩展；导出路径校验 |
| v1.9 | 对齐 architecture v1.9：Controller manage 写进门、subjects `@RequireAclSubjectsList`、QueryCacheCoherency generation、ActiveAccessToken 内存 TTL；含 v1.8 对齐项（Cache Key、409 layout、`forceSyncSession` 等） |
