# EasyBI - 企业级敏捷BI报表系统架构设计文档

> **版本**: v1.9  
> **日期**: 2026-07-04  
> **技术栈**: Spring Boot 3.x + React 18 + ECharts 5.x + @antv/s2 + **MySQL 8** + Redis 7

---

## 目录

1. [系统整体架构](#一系统整体架构)
2. [数据源集成层设计](#二数据源集成层设计)
3. [核心数据模型设计](#三核心数据模型设计)
4. [报表类型体系](#四报表类型体系)
5. [仪表盘拖拽布局系统](#五仪表盘拖拽布局系统)
6. [查询引擎与缓存策略](#六查询引擎与缓存策略)
7. [前端架构设计](#七前端架构设计)
8. [后端服务设计（Spring Boot）](#八后端服务设计spring-boot)
9. [核心数据流设计](#九核心数据流设计)
10. [安全架构设计](#十安全架构设计)
11. [部署架构](#十一部署架构)
12. [技术选型总结](#十二技术选型总结)
13. [实施路线图](#十三实施路线图)
14. [核心设计亮点总结](#十四核心设计亮点总结)
15. [架构优化修订说明](#十五架构优化修订说明)
16. [v1.2 补充设计](#十六v12-补充设计)
17. [v1.3 一致性修复](#十七v13-一致性修复)
18. [多平台开发与部署](#十八多平台开发与部署)
19. [v1.5 审计优化补充](#十九v15-审计优化补充)
20. [v1.6 元数据库 MySQL 变更](#二十v16-元数据库-mysql-变更)
21. [v1.7 服务分层与 core 去 Spring 化](#二十一v17-服务分层与-core-去-spring-化)
22. [v1.7 演进：Maven 子模块与 WebSocket 多实例](#二十二v17-演进maven-子模块与-websocket-多实例)
23. [v1.8 安全、缓存与公开 API 一致性](#二十三v18-安全缓存与公开-api-一致性)
24. [v1.9 权限进门、缓存 generation 与 JTI](#二十四v19-权限进门缓存-generation-与-jti)

**实施文档**：[开发规范](./development-standards.md) · [开发计划](./development-plan.md)

---

## 一、系统整体架构

### 1.1 分层架构图

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          📊 展示层 (Presentation)                        │
│  ┌──────────┐ ┌──────────┐ ┌───────────┐ ┌──────────┐ ┌─────────────┐ │
│  │仪表盘设计器│ │报表查看器 │ │数据源管理  │ │权限管理   │ │ 系统配置     │ │
│  │(拖拽布局) │ │(图表渲染)│ │(连接配置) │ │(RBAC)    │ │(主题/参数) │ │
│  └──────────┘ └──────────┘ └───────────┘ └──────────┘ └─────────────┘ │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    🔌 接入层 (MVP: Nginx + Spring Security)              │
│      HTTPS终止 │ 静态资源 │ /api 反代 │ JWT认证 │ 限流 │ 请求日志         │
│      ※ Phase 4+ 可演进为独立 Gateway (Spring Cloud Gateway / Kong)       │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                       ⚙️ 核心服务层 (v1.7 实现)                            │
│  Controller → service/query（Chart/Dashboard/Published 查询）            │
│            → service/dashboard（Crud/Publish/Trash/Version）               │
│            → DatasetService / DataSourceService / ExportService           │
│  easybi-query：QueryEngine + ChartSQLBuilder + QueryCache 契约（无 Spring）   │
│  easybi-metadata：AdapterFactory + ConnectionPoolManager（无 Spring）        │
│  easybi-server.validation：layout/security 校验（纯 Java，依赖 query）          │
│  缓存：QueryCache(Redis L2) + MetadataCacheService(Caffeine L3)           │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                       💾 数据存储层 (Data Storage)                       │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────────────┐  │
│  │ MySQL 8      │  │ Redis        │  │  MinIO / OSS (Phase 2+)    │  │
│  │ (元数据+配置)│  │ (查询缓存)    │  │  (文件存储/导出)              │  │
│  └──────────────┘  └──────────────┘  └──────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                     🗄️ 异构数据源层 (Heterogeneous Sources)              │
│  ┌──────┐ ┌──────┐ ┌───────┐ ┌────────┐ ┌──────┐ ┌──────┐ ┌────────┐ │
│  │MySQL │ │PgSQL │ │Oracle│ │SQL Srv │ │Hive  │ │CK    │ │API/File│ │
│  └──────┘ └──────┘ └───────┘ └────────┘ └──────┘ └──────┘ └────────┘ │
└─────────────────────────────────────────────────────────────────────────┘
```

### 1.2 BI 语义分层架构

> 采用 BI 领域标准术语，避免与 ETL 数仓分层（ODS/DWD/DWS/ADS）混淆。EasyBI 不做 ODS 落地存储，仅做实时查询与语义建模。

```
┌──────────────────────────────────────────────────┐
│         Presentation Layer (展示层)               │
│  仪表盘 | 图表 Widget | 全局/局部筛选器 | 主题     │
└──────────────────────────────────────────────────┘
                      ▲
┌──────────────────────────────────────────────────┐
│          Semantic Layer (语义层)                   │
│  数据集 | 计算字段 | Join 模型 | 行级权限 | 脱敏    │
└──────────────────────────────────────────────────┘
                      ▲
┌──────────────────────────────────────────────────┐
│        Connectivity Layer (连接层)                 │
│  数据源适配器 | 连接池隔离 | 元数据同步 | Schema 发现│
└──────────────────────────────────────────────────┘
                      ▲
┌──────────────────────────────────────────────────┐
│      External Data Sources (外部数据源)             │
│  MySQL / PostgreSQL / ClickHouse / Hive / File... │
└──────────────────────────────────────────────────┘
```

### 1.3 多租户与工作空间（Phase 4+ 规划，当前 V1 未实现）

> **当前实现**：V1 基线 schema **不含** `tenant_id`、`bi_category` 与分类目录；权限为全局 RBAC + 资源 ACL。以下为企业版扩展参考，非现网行为。

企业部署场景下，元数据表可增加 `tenant_id` 字段，实现租户级隔离：

| 隔离维度 | 策略 |
|----------|------|
| 元数据 | 所有业务表带 `tenant_id`，MVP 默认 `'default'`，查询自动过滤 |
| 连接池 | 每个数据源独立 HikariCP 池，`maxPoolSize` + `queryTimeout` 可配 |
| 缓存 | Cache Key 含 `tenantId` + `userDataScopeHash` |
| 文件 | MinIO 按 `{tenant_id}/exports/` 路径隔离 |

### 1.4 审计平台（Phase 4）

| 能力 | 实现 |
|------|------|
| 操作审计 | `@Audited` + `AuditedAspect` → `bi_audit_log`（异步） |
| 查询审计 | `ChartQuerySupport.auditQuery` → `QueryAuditService` → `bi_query_log`（异步） |
| 读取 API | `GET /api/v1/audit/operations` · `GET /api/v1/audit/queries` |
| 权限 | `audit:view`（租户 admin 默认具备） |
| 管理页 | 前端 `/admin/audit`（操作/查询 Tab + 时间/类型筛选） |

**操作审计 action 清单：**

| action | 触发 |
|--------|------|
| `auth.login` | 登录（含失败） |
| `dashboard.create/save/patchLayout/publish/rotatePublishToken/unpublish/rollback/delete/restore/purge` | 仪表盘生命周期与回收站 |
| `permission.grant/revoke` | 资源 ACL |
| `datasource.create/update/delete` · `dataset.create/update/delete` | 数据源 / 数据集写操作 |
| `auth.refresh` · `export.chart` | 刷新令牌 · 图表 Excel 导出 |

**仪表盘回收站（`dashboard.delete` / `dashboard.restore` / `dashboard.purge`）：**

- API：`DELETE /api/v1/dashboards/:id`（软删除）· `GET /dashboards/trash` · `POST /:id/restore` · `DELETE /:id/purge`（需 `dashboard:manage`）
- 软删除：设置 `deleted_at`；列表/详情过滤 `deleted_at IS NULL`；已发布则取消发布并清空 `publish_token`
- 恢复：清空 `deleted_at`；彻底删除：删除 `bi_chart`、`bi_dashboard_version` 及 `bi_dashboard` 行
- 定时：`easybi.dashboard.trash.retention-days`（默认 30）每日 purge 超期回收站条目

**实现要点：** `AuditedAspect` 在 HTTP 请求线程同步捕获 `userId`、`IP`、`User-Agent` 后传入异步落库，避免 `@Async` 丢失 `SecurityContext`。

---

## 二、数据源集成层设计

### 2.1 数据源抽象模型（适配器模式）

```java
// 数据源适配器接口
public interface DataSourceAdapter {
    
    /** 适配器标识 */
    DataSourceType getType();
    
    /** 测试连接 */
    ConnectionTestResult testConnection(ConnectionConfig config);
    
    /** 获取所有Schema */
    List<SchemaVO> fetchSchemas(ConnectionConfig config);
    
    /** 获取指定Schema下的所有表 */
    List<TableVO> fetchTables(ConnectionConfig config, String schema);
    
    /** 获取表的所有字段 */
    List<ColumnVO> fetchColumns(ConnectionConfig config, String schema, String table);
    
    /** 执行查询 (连接由 ConnectionPoolManager 提供) */
    QueryResult executeQuery(PooledConnection conn, String sql, Map<String, Object> params, QueryOptions options);
    
    /** 执行查询(流式，大数据量) */
    Stream<Map<String, Object>> executeStreamQuery(PooledConnection conn, String sql, QueryOptions options);
    
    /** 获取数据源能力声明 */
    DataSourceCapability getCapability();
}
```

### 2.2 连接池管理（ConnectionPoolManager）

每个已注册数据源维护**独立 HikariCP 连接池**，避免多租户/多数据源互相挤占连接。

```java
@Component
public class ConnectionPoolManager {
    
    /** sourceId → HikariDataSource，懒加载 + 配置变更时重建 */
    private final ConcurrentHashMap<String, HikariDataSource> pools = new ConcurrentHashMap<>();
    
    public PooledConnection borrow(String sourceId, ConnectionConfig config) {
        HikariDataSource ds = pools.computeIfAbsent(sourceId, id -> createPool(config));
        return new PooledConnection(ds.getConnection(), sourceId);
    }
    
    private HikariDataSource createPool(ConnectionConfig config) {
        HikariConfig hc = new HikariConfig();
        hc.setJdbcUrl(config.getJdbcUrl());
        hc.setMaximumPoolSize(config.getMaxPoolSize() != null ? config.getMaxPoolSize() : 10);
        hc.setConnectionTimeout(10_000);
        hc.setValidationTimeout(3_000);
        hc.setReadOnly(true);  // BI 查询强制只读
        return new HikariDataSource(hc);
    }
    
    /** 数据源配置更新 / 删除时销毁旧池 */
    public void evictPool(String sourceId) { ... }
}
```

| 参数 | 默认值 | 说明 |
|------|--------|------|
| `maxPoolSize` | 10 | 单数据源最大连接数 |
| `queryTimeout` | 30s | 单查询超时，超时 kill |
| `connectionTimeout` | 10s | 从池获取连接超时 |

### 2.3 支持的数据源类型

**元数据浏览**（库/表/字段）：统一走 JDBC `DatabaseMetaData`，任意已注册 JDBC 驱动均可浏览，不限于 MySQL/PostgreSQL 专有 SQL。

**连接方式**：预设 MySQL/PostgreSQL（host/port），或 **通用 JDBC**（`jdbcUrl` + `driverClassName` + 查询方言 `sqlDialect`：`mysql` / `postgresql` / `oracle` / `sqlserver`）。

| 类别 | 数据源 | 优先级 | 交付阶段 |
|------|--------|--------|----------|
| **关系型数据库** | MySQL, PostgreSQL | P0 | Phase 1 |
| **通用 JDBC** | 自定义 URL + 驱动（SQL Server、Oracle、H2 等） | P0 | 已实现连接与元数据 |
| **关系型数据库** | Oracle, SQL Server, MariaDB | P0 | Phase 3 |
| **OLAP引擎** | ClickHouse, Apache Doris, StarRocks | P0 | Phase 4 |
| **文件数据** | Excel (.xlsx/.xls), CSV, JSON | P0 | Phase 2 |
| **大数据引擎** | Hive/SparkSQL, Presto/Trino | P1 | Phase 4 |
| **API接口** | RESTful API, GraphQL | P1 | Phase 4 |
| **时序数据库** | InfluxDB, TDengine | P2 | 按需 |

---

## 三、核心数据模型设计

### 3.1 核心实体关系（ER图）

```
┌──────────────┐       ┌──────────────┐       ┌──────────────┐
│  DataSource  │1─────*│   Dataset    │1─────*│ DatasetField │
│  数据源       │       │   数据集      │       │   字段        │
└──────────────┘       └──────┬───────┘       └──────────────┘
                              │1
                              │*  (join_model 类型)
                              ▼
                       ┌──────────────┐
                       │DatasetRelation│
                       │  表关联配置    │
                       └──────────────┘

┌──────────────┐       ┌──────────────┐       ┌──────────────┐
│  Dashboard   │1─────*│    Chart     │*─────1│   Dataset    │
│  仪表盘       │       │    图表       │       │   数据集      │
│ - layout_config│     │ - config     │       │              │
│   (布局 SSOT) │       │ (无 position) │       │              │
└──────────────┘       └──────────────┘       └──────────────┘
       │
       │ layout_config.widgets[] 包含:
       │   chart / filter / text / image / divider / tab
       │   + linkageOutput / linkageScope (持久化)
       │
       │ 局部筛选器 → bi_chart.config.filters
       │ 全局筛选器 → layout widget (type=filter) + target_fields

┌──────────────┐  *──*  ┌──────────────┐       ┌──────────────────┐
│    User      │───────│     Role     │       │ResourcePermission│
│  用户         │       │    角色       │       │  资源级 ACL       │
│ - data_scope │       │ - permissions│       │ dashboard/dataset│
└──────────────┘       └──────────────┘       └──────────────────┘
```

**存储职责划分（避免双轨）：**

| 数据 | 唯一真相源 | 说明 |
|------|------------|------|
| Widget 布局 `{x,y,w,h}` | `bi_dashboard.layout_config.widgets[]` | 含所有 Widget 类型 |
| 联动规则 | `layout_config.widgets[].linkageOutput` + `linkageScope` | 不在 ChartConfig 中；运行时仅读 linkageOutput |
| 图表业务配置 | `bi_chart.config` | 维度/度量/样式/局部筛选 |
| 图表类型 | `bi_chart.chart_type` | 权威字段；`config.chartType` 保存时须同步 |
| 全局筛选器控件 | `layout_config` 中 `type=filter` 的 Widget | 不再使用独立 Filter 表 |
| 联动运行时状态 | 前端 Zustand | 点击触发，不持久化 |

### 3.2 数据库核心表设计

> 建表顺序：数据源 → 数据集 → 关联表 → 字段 → 仪表盘 → 图表 → 权限。  
> **元数据库**：MySQL 8（utf8mb4）。**Flyway SSOT**：`easybi-server/src/main/resources/db/migration/<vendor>/`（**V1** 基线 DDL + 演示种子 / **V2** `bi_resource_permission` 主体唯一约束；**Flyway 不插入用户**，dev 由 `DevSeedUserBootstrap` 补演示账号）。  
> 下列 SQL 与 **V1 基线**一致；**不含** `tenant_id`、`bi_category` 与分类目录（企业版扩展见 §1.3）。

```sql
-- ==================== 数据源管理 ====================
CREATE TABLE bi_data_source (
    id              VARCHAR(36) PRIMARY KEY,
    name            VARCHAR(200) NOT NULL,
    source_type     VARCHAR(50) NOT NULL,
    config          JSON NOT NULL,
    pool_config     JSON DEFAULT '{"maxPoolSize":10,"queryTimeoutMs":30000}',
    status          VARCHAR(20) DEFAULT 'active',
    sync_interval   INT DEFAULT 3600,
    last_sync_at    TIMESTAMP,
    schema_stale    BOOLEAN DEFAULT FALSE,
    created_by      VARCHAR(36),
    created_at      TIMESTAMP DEFAULT NOW(),
    updated_at      TIMESTAMP DEFAULT NOW(),
    deleted_at      TIMESTAMP              -- 软删除
);

-- ==================== 数据集管理 ====================
CREATE TABLE bi_dataset (
    id              VARCHAR(36) PRIMARY KEY,
    name            VARCHAR(200) NOT NULL,
    source_id       VARCHAR(36) REFERENCES bi_data_source(id),
    dataset_type    VARCHAR(20) NOT NULL,   -- sql_query, table | union | join_model
    query_config    JSON NOT NULL,
    cache_ttl       INT DEFAULT 300,
    row_limit       INT DEFAULT 10000,
    schema_snapshot JSON,
    schema_stale    BOOLEAN DEFAULT FALSE,
    description     TEXT,
    created_by      VARCHAR(36),
    created_at      TIMESTAMP DEFAULT NOW(),
    updated_at      TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_dataset_source ON bi_dataset(source_id);

-- ==================== 数据集 Join 关联 (join_model 类型) ====================
CREATE TABLE bi_dataset_relation (
    id              VARCHAR(36) PRIMARY KEY,
    dataset_id      VARCHAR(36) REFERENCES bi_dataset(id) ON DELETE CASCADE,
    left_table      VARCHAR(200) NOT NULL,
    right_table     VARCHAR(200) NOT NULL,
    join_type       VARCHAR(20) NOT NULL,   -- inner | left | right
    join_condition  JSON NOT NULL,         -- [{left_field, right_field, op}]
    sort_order      INT DEFAULT 0
);

CREATE INDEX idx_relation_dataset ON bi_dataset_relation(dataset_id);

-- union 类型: query_config 结构 (Phase 3, 无需额外表)
-- {
--   "unionType": "UNION ALL",
--   "queries": [
--     {"alias": "orders", "sql": "SELECT ... FROM orders"},
--     {"alias": "returns", "sql": "SELECT ... FROM returns"}
--   ]
-- }

-- ==================== 数据集字段 ====================
CREATE TABLE bi_dataset_field (
    id              VARCHAR(36) PRIMARY KEY,
    dataset_id      VARCHAR(36) REFERENCES bi_dataset(id) ON DELETE CASCADE,
    field_name      VARCHAR(200) NOT NULL,
    display_name    VARCHAR(200),
    data_type       VARCHAR(50) NOT NULL,   -- string, number, date, boolean, geo
    field_role      VARCHAR(50) DEFAULT 'dimension', -- dimension, measure
    is_calculated   BOOLEAN DEFAULT FALSE,  -- 是否计算字段
    formula         TEXT,                   -- 计算表达式(仅允许引用 schema_snapshot 白名单字段)
    format_config   JSON,                  -- 格式化配置
    sort_order      INT DEFAULT 0,
    visible         BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_field_dataset ON bi_dataset_field(dataset_id);

-- ==================== 仪表盘 (须在 bi_chart 之前创建) ====================
CREATE TABLE bi_dashboard (
    id              VARCHAR(36) PRIMARY KEY,
    name            VARCHAR(200) NOT NULL,
    description     TEXT,
    layout_config   JSON NOT NULL,         -- 布局 SSOT，见 5.3 节 schema
    theme_config    JSON,
    auto_refresh    INT DEFAULT 0,
    is_published    BOOLEAN DEFAULT FALSE,
    publish_token   VARCHAR(64),
    publish_token_expires_at DATETIME,     -- NULL=永不过期
    publish_url     VARCHAR(500),
    permission_type VARCHAR(20) DEFAULT 'private',
    version         INT DEFAULT 1,
    created_by      VARCHAR(36),
    created_at      TIMESTAMP DEFAULT NOW(),
    updated_at      TIMESTAMP DEFAULT NOW(),
    deleted_at      TIMESTAMP
);

-- ==================== 图表配置 (无 position，布局见 layout_config) ====================
CREATE TABLE bi_chart (
    id              VARCHAR(36) PRIMARY KEY,
    dashboard_id    VARCHAR(36) REFERENCES bi_dashboard(id) ON DELETE CASCADE,
    widget_id       VARCHAR(36) NOT NULL,   -- 对应 layout_config.widgets[].id
    dataset_id      VARCHAR(36) REFERENCES bi_dataset(id),
    chart_type      VARCHAR(50) NOT NULL,   -- 权威类型字段
    title           VARCHAR(200),
    config          JSON NOT NULL,         -- ChartConfig 统一 schema (dimensions/measures)
    -- config 示例 (与 TypeScript ChartConfig 一致):
    -- {
    --   "chartType": "bar",
    --   "dimensions": [{"field_id": "xxx", "display_name": "月份"}],
    --   "measures": [{"field_id": "yyy", "aggregation": "sum", "alias": "销售额"}],
    --   "series": {"field_id": "zzz", "display_name": "地区"},
    --   "filters": [{"field_id": "aaa", "op": "eq", "value": "2024"}],
    --   "sort": [{"field_name": "销售额", "order": "desc"}],
    --   "style": {"colors": [...], "legend": {...}}
    -- }
    -- 注意: config.chartType 必须与 chart_type 一致，保存时服务端校验
    refresh_interval INT DEFAULT 0,
    created_at      TIMESTAMP DEFAULT NOW(),
    updated_at      TIMESTAMP DEFAULT NOW(),
    UNIQUE(dashboard_id, widget_id)
);

CREATE INDEX idx_chart_dashboard ON bi_chart(dashboard_id);

-- bi_global_filter 已废弃 (v1.2)，全局筛选器并入 layout_config.widgets (type=filter)

-- ==================== 权限管理 (多角色 RBAC) ====================
CREATE TABLE bi_role (
    id              VARCHAR(36) PRIMARY KEY,
    name            VARCHAR(100) NOT NULL UNIQUE,
    description     TEXT,
    permissions     JSON NOT NULL,         -- ["dashboard:view", "datasource:manage", ...]
    created_at      TIMESTAMP DEFAULT NOW()
);

CREATE TABLE bi_user (
    id              VARCHAR(36) PRIMARY KEY,
    username        VARCHAR(100) NOT NULL UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,
    display_name    VARCHAR(200),
    data_scope      JSON,                  -- 行级权限，见 10.4 节 Schema
    status          VARCHAR(20) DEFAULT 'active',
    last_login_at   TIMESTAMP,
    created_at      TIMESTAMP DEFAULT NOW()
);

CREATE TABLE bi_user_role (
    user_id         VARCHAR(36) REFERENCES bi_user(id) ON DELETE CASCADE,
    role_id         VARCHAR(36) REFERENCES bi_role(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, role_id)
);

CREATE TABLE bi_resource_permission (
    id              VARCHAR(36) PRIMARY KEY,
    resource_type   VARCHAR(50) NOT NULL,   -- dashboard | dataset | datasource
    resource_id     VARCHAR(36) NOT NULL,
    subject_type    VARCHAR(20) NOT NULL,   -- user | role
    subject_id      VARCHAR(36) NOT NULL,
    permission      VARCHAR(50) NOT NULL,   -- view | edit | manage | deny
    created_at      TIMESTAMP DEFAULT NOW(),
    UNIQUE(resource_type, resource_id, subject_type, subject_id)  -- Flyway V2
);

CREATE INDEX idx_resource_perm ON bi_resource_permission(resource_type, resource_id);

-- ==================== 仪表盘版本历史 (Phase 3) ====================
CREATE TABLE bi_dashboard_version (
    id              VARCHAR(36) PRIMARY KEY,
    dashboard_id    VARCHAR(36) REFERENCES bi_dashboard(id) ON DELETE CASCADE,
    version         INT NOT NULL,
    snapshot        JSON NOT NULL,         -- 完整 dashboard + charts 快照
    created_by      VARCHAR(36),
    created_at      TIMESTAMP DEFAULT NOW()
);

-- ==================== 查询历史与审计 ====================
CREATE TABLE bi_query_log (
    id              VARCHAR(36) PRIMARY KEY,
    user_id         VARCHAR(36),
    chart_id        VARCHAR(36),
    dataset_id      VARCHAR(36),
    sql_text        TEXT,
    query_time_ms   INT,
    row_count       INT,
    row_limit       INT DEFAULT 0,
    truncated       BOOLEAN DEFAULT FALSE,
    cache_hit       BOOLEAN DEFAULT FALSE,
    error_message   TEXT,
    created_at      TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_query_log_user ON bi_query_log(user_id);
CREATE INDEX idx_query_log_time ON bi_query_log(created_at);

-- ==================== 操作审计 ====================
CREATE TABLE bi_audit_log (
    id              VARCHAR(36) PRIMARY KEY,
    user_id         VARCHAR(36),
    action          VARCHAR(64) NOT NULL,   -- auth.login / dashboard.delete / dashboard.save ...
    resource_type   VARCHAR(50),
    resource_id     VARCHAR(36),
    detail          JSON,
    ip              VARCHAR(64),
    user_agent      VARCHAR(500),
    success         TINYINT(1) NOT NULL DEFAULT 1,
    error_message   TEXT,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_audit_action ON bi_audit_log (action);

-- ==================== 异步导出任务 ====================
CREATE TABLE bi_export_task (
    id              VARCHAR(36) PRIMARY KEY,
    user_id         VARCHAR(36) NOT NULL,
    task_type       VARCHAR(20) NOT NULL,   -- pdf | excel | csv
    resource_type   VARCHAR(20) NOT NULL,   -- dashboard | chart
    resource_id     VARCHAR(36) NOT NULL,
    request_payload JSON,                   -- 异步导出请求体（runtimeFilters 等）
    status          VARCHAR(20) DEFAULT 'pending',  -- pending | running | done | failed
    progress        INT DEFAULT 0,          -- 0-100
    file_path       VARCHAR(500),           -- MinIO 对象路径
    error_message   TEXT,
    expires_at      TIMESTAMP,              -- 下载链接过期时间
    created_at      TIMESTAMP DEFAULT NOW(),
    updated_at      TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_export_task_user ON bi_export_task(user_id);
CREATE INDEX idx_export_task_status ON bi_export_task(status);
```

---

## 四、报表类型体系

### 4.1 图表交付矩阵（按 Phase）

> 第四章「图表全集」为产品愿景；下表为各阶段实际交付范围，与 ChartPlugin 注册表一一对应。

| 图表 | chart_type | Phase | 渲染引擎 |
|------|------------|-------|----------|
| 柱状图 | bar | 1 | ECharts |
| 折线图 | line | 1 | ECharts |
| 饼图 | pie | 1 | ECharts |
| 明细表格 | table | 1 | Ant Design Table |
| KPI 卡片 | kpi | 1 | 自研 |
| 散点图 | scatter | 2 | ECharts |
| 面积图 | area | 2 | ECharts |
| 漏斗图 | funnel | 2 | ECharts |
| 雷达图 | radar | 2 | ECharts |
| 交叉透视表 | pivot | 2 | @antv/s2 |
| 地图 | map_china | 2 | ECharts |
| 条形图/堆叠/组合图等 | bar_* / mix | 3 | ECharts |
| 桑基/旭日/词云等 | sankey / sunburst / wordcloud | 4 | ECharts 扩展 |

### 4.2 图表类型全集（产品愿景）

```
┌─────────────────────────────────────────────────────────────────────┐
│                         📊 图表类型全集                              │
├───────────────┬───────────────┬───────────────┬─────────────────────┤
│  📋 表格类     │  📈 趋势类     │  📊 对比类     │  🗺️ 地理类          │
├───────────────┼───────────────┼───────────────┼─────────────────────┤
│ • 明细表格    │ • 折线图      │ • 柱状图      │ • 中国地图           │
│ • 交叉透视表  │ • 面积图      │ • 堆叠柱状图  │ • 省市地图           │
│ • 聚合表格    │ • 平滑曲线图  │ • 条形图      │ • 散点地图           │
│ • 排名表      │ • 阶梯图      │ • 分组柱状图  │ • 热力地图           │
│ • 数据列表    │ • 趋势对比图  │ • 双向柱状图  │ • 流向地图           │
├───────────────┼───────────────┼───────────────┼─────────────────────┤
│  🥧 占比类     │  📉 分布类     │  🎯 指标类     │  🔄 关系类          │
├───────────────┼───────────────┼───────────────┼─────────────────────┤
│ • 饼图        │ • 散点图      │ • KPI卡片     │ • 桑基图             │
│ • 环形图      │ • 气泡图      │ • 仪表盘      │ • 关系图             │
│ • 玫瑰图      │ • 直方图      │ • 进度条      │ • 树图               │
│ • 旭日图      │ • 箱线图      │ • 指标对比卡  │ • 旭日图             │
│ • 漏斗图      │ • 热力图      │ • 趋势指标卡  │ • 和弦图             │
├───────────────┼───────────────┼───────────────┼─────────────────────┤
│  📐 特殊图表   │               │               │                     │
├───────────────┼───────────────┼───────────────┼─────────────────────┤
│ • 雷达图      │ • 词云图      │ • 瀑布图      │ • 组合图(柱+线)      │
│ • 水球图      │ • 象形柱图    │ • 股市K线图   │ • 时间轴             │
└───────────────┴───────────────┴───────────────┴─────────────────────┘
```

### 4.3 图表配置模型（维度-度量模型）

```typescript
// 图表配置的核心抽象 - 维度和度量模型
interface ChartConfig {
  chartType: ChartType;
  // === 数据映射 (统一 schema，前后端/DDL 一致) ===
  dimensions: DimensionConfig[];   // 维度（X轴/分类）
  measures: MeasureConfig[];       // 度量（Y轴/数值/指标）
  series?: DimensionConfig;        // 系列（分组/图例，单个维度）
  filters?: FilterCondition[];     // 局部筛选条件
  
  // === 交互配置 (联动仅存 layout_config.widgets，此处不含 linkage) ===
  drill_down?: DrillConfig;        // 下钻配置
  jump?: JumpConfig;               // 跳转配置
  
  // === 样式配置 ===
  style: ChartStyle;
  
  // === 分析功能 ===
  analytics?: {
    trend_line?: boolean;          // 趋势线
    reference_line?: ReferenceLine[]; // 参考线
    forecast?: ForecastConfig;     // 预测
    anomaly_detection?: boolean;   // 异常检测
  };
}

interface MeasureConfig {
  field_id: string;
  aggregation: 'sum' | 'avg' | 'count' | 'count_distinct' | 'max' | 'min' | 'median' | 'first' | 'last';
  alias: string;
  format?: string;                 // #,##0.00, 0.00%
  sort?: 'asc' | 'desc';
  quick_calc?: 'yoy' | 'mom' | 'running_total' | 'rank' | 'percent_of_total';
}
```

---

## 五、仪表盘拖拽布局系统

> **Phase 1**：固定布局（预置 Widget 位置，不支持拖拽）。**Phase 2** 起启用完整拖拽设计器。

### 5.1 布局引擎设计

```
┌─────────────────────────────────────────────────────────────┐
│  🔧 顶部工具栏                                               │
│  [撤销] [重做] [保存] [预览] [发布] [导出*] [全局筛选器] [主题]  │
│  *导出按钮 Phase 2 启用                                        │
├──────────┬──────────────────────────────────────────────────┤
│          │                                                  │
│ 📦       │           📐 画布区域 (Grid Layout)               │
│ 组件面板  │  ┌──────────┐ ┌──────────┐ ┌──────────────────┐ │
│          │  │          │ │          │ │                  │ │
│ 📊 图表  │  │  KPI卡片  │ │  柱状图   │ │    折线图         │ │
│  ├柱状图  │  │          │ │          │ │                  │ │
│  ├折线图  │  └──────────┘ └──────────┘ └──────────────────┘ │
│  ├饼图    │  ┌────────────────────────────────────────────┐ │
│  ├散点图  │  │                                            │ │
│  └...    │  │              明细表格                        │ │
│          │  │                                            │ │
│ 📋 表格  │  └────────────────────────────────────────────┘ │
│  ├明细表  │  ┌──────────┐ ┌──────────┐ ┌──────────────────┐ │
│  ├透视表  │  │          │ │          │ │                  │ │
│  └汇总表  │  │  饼图     │ │  漏斗图   │ │    雷达图         │ │
│          │  │          │ │          │ │                  │ │
│ 🎯 指标  │  └──────────┘ └──────────┘ └──────────────────┘ │
│  ├KPI卡片 │                                                  │
│  ├仪表盘  │                                                  │
│  └进度条  │                                                  │
│          │                                                  │
│ 🗺️ 地图  │  网格: 12列 x N行, 组件可自由拖拽/缩放            │
│  └...    │                                                  │
│          │                                                  │
│ 🔧 筛选器│                                                  │
│  └...    │                                                  │
│          │                                                  │
├──────────┴──────────────────────────────────────────────────┤
│  ⚙️ 底部状态栏: 已保存 ✅ | 最后查询: 0.8s | 总行数: 12,345   │
└─────────────────────────────────────────────────────────────┘
```

### 5.2 拖拽交互核心设计

> TypeScript 类型与 5.3 `layout_config` JSON **字段名完全一致**。

```typescript
/** 与 bi_dashboard.layout_config 同构，持久化时整体写入 layout_config 列 */
interface DashboardLayout {
  grid: {
    cols: 12;
    rowHeight: 30;
    compactType: 'vertical';
    margin: [number, number];
  };
  background: string;
  widgets: DashboardWidget[];       // 含 chart / filter / text 等，无独立 globalFilters
}

interface DashboardWidget {
  id: string;                      // Widget 唯一 ID，对应 bi_chart.widget_id
  type: 'chart' | 'filter' | 'text' | 'image' | 'divider' | 'tab';
  refId?: string;                  // type=chart 时 = bi_chart.id (UUID，客户端或服务端生成)
  x: number; y: number;
  w: number; h: number;
  minW?: number; minH?: number;
  config?: FilterConfig | TextConfig;  // chart 类 Widget 的业务配置在 bi_chart.config
  linkageOutput?: LinkageRule[];
  linkageScope?: 'all' | 'explicit';
}

interface LinkageRule {
  sourceWidgetId: string;
  sourceFieldId: string;
  targetWidgetId: string;
  targetFieldId: string;
}
```

### 5.3 布局唯一真相源（layout_config Schema）

`bi_dashboard.layout_config` 是**所有 Widget 布局与联动的唯一真相源**。`bi_chart` 不含 `position` 字段。

**保存流程（单事务）：**

```
前端 PUT /dashboards/:id  (body.version 必填)
  │
  ├─ 1. SELECT ... FOR UPDATE bi_dashboard WHERE id=? AND version=?
  │     → 版本不匹配返回 409 Conflict
  │
  ├─ 2. UPDATE bi_dashboard SET layout_config=?, version=version+1
  │
  ├─ 3. UPSERT bi_chart (按 widget.refId = bi_chart.id)
  │     → 新建 chart: 服务端生成 refId (UUID)，回写 widget.refId
  │     → 删除 layout 中已移除的 chart 行
  │
  └─ 4. COMMIT (任一步失败整体 ROLLBACK)
```

**ID 约定：**

| 字段 | 生成方 | 说明 |
|------|--------|------|
| `widget.id` | 前端 | 布局内唯一，稳定不变 |
| `widget.refId` | 服务端（新建时） | = `bi_chart.id` |
| `bi_chart.widget_id` | = `widget.id` | 关联布局与图表行 |

**PATCH /dashboards/:id/layout**：Phase 2 可选；须同样携带 `version`，仅更新 `layout_config`，不触发 chart upsert（纯布局拖拽场景）。

**layout_config 结构：**

```json
{
  "grid": { "cols": 12, "rowHeight": 30, "compactType": "vertical", "margin": [10, 10] },
  "background": "#f5f5f5",
  "widgets": [
    {
      "id": "w-001",
      "type": "chart",
      "refId": "chart-uuid-001",
      "x": 0, "y": 0, "w": 4, "h": 8,
      "linkageOutput": [{ "sourceWidgetId": "w-001", "targetWidgetId": "w-002", "sourceFieldId": "f-region", "targetFieldId": "f-region" }]
    },
    {
      "id": "w-filter-01",
      "type": "filter",
      "x": 0, "y": 0, "w": 12, "h": 2,
      "config": {
        "widgetType": "date_picker",
        "targetFields": [{ "widgetId": "w-001", "fieldId": "f-date" }],
        "defaultValue": null
      }
    },
    {
      "id": "w-text-01",
      "type": "text",
      "x": 0, "y": 0, "w": 12, "h": 1,
      "config": { "content": "销售概览", "fontSize": 18 }
    }
  ]
}
```

### 5.4 撤销/重做（Phase 2）

设计器维护操作历史栈（Zustand middleware），每次布局/配置变更 push 快照，上限 50 步：

```typescript
interface DesignerHistory {
  past: DashboardSnapshot[];
  present: DashboardSnapshot;
  future: DashboardSnapshot[];
}
```

**状态职责边界：**

| 存储 | 职责 |
|------|------|
| Zustand `useDashboardStore`（`stores/dashboard/*` 分片） | 设计器 layout、联动运行时、undo/redo |
| TanStack Query | 查询结果 (ChartQueryResult)、元数据列表 |
| bi_dashboard + bi_chart | 持久化真相源 |

## 六、查询引擎与缓存策略

### 6.1 查询执行流程

```
用户请求图表数据
      │
      ▼
┌─────────────┐    命中    ┌─────────────┐
│  L2 查询缓存 │──────────▶│  返回缓存结果  │
│  (Redis)    │           └─────────────┘
└─────────────┘
      │ 未命中
      ▼
┌─────────────┐
│PermissionGuard│  注入行级权限 data_scope → WHERE 条件 (Phase 1: 空实现)
└─────────────┘
      │
      ▼
┌─────────────┐
│SemanticResolver│ 解析 dataset 类型 (sql/table/join_model/union)
└─────────────┘      → 生成基础 FROM 子句
      │
      ▼
┌─────────────┐
│ChartSQLBuilder│  ChartConfig → SELECT/GROUP BY/ORDER BY
└─────────────┘
      │
      ▼
┌─────────────┐
│SQLDialectResolver│ 聚合函数、LIMIT、日期函数、MEDIAN 方言化
└─────────────┘
      │
      ▼
┌─────────────┐
│SQLInjectionGuard│  AST 解析 + 字段白名单 + 黑名单
└─────────────┘
      │
      ▼
┌─────────────┐
│QueryExecutor  │  独立连接池 → 超时 kill(30s) → 流式读取 → LIMIT ≤ 50000
└─────────────┘
      │
      ▼
┌─────────────┐
│ResultTransformer│ 原始行 → ChartQueryResult + quick_calc 二次计算(Phase 4)
└─────────────┘
      │
      ▼
┌─────────────┐     ┌─────────────┐
│  写入 L2 缓存 │    │  返回结果     │
└─────────────┘    └─────────────┘
```

### 6.2 三级缓存体系

| 层级 | 介质 | 内容 | TTL / 策略 |
|------|------|------|------------|
| **L1 浏览器** | TanStack Query | ChartQueryResult | staleTime 30s，设计态 debounce 500ms |
| **L2 服务端** | Redis | ChartQueryResult 序列化 | dataset.cache_ttl |
| **L3 本地** | Caffeine | 元数据/字段列表/schema_snapshot | 5min |

**Cache Key 组成（`CacheKeyGenerator.generate`）：**

```
easybi:query:u:{userId}:ds:{datasetId}:{sha256Hex32}
```

- Hash 载荷含：`userId`、`skipRowLevel`、`dataScopeHash`、`baseSqlHash`、`datasetId`、`chartType`、`chartConfig` JSON
- Redis 侧维护双索引 Set：`easybi:query:index:u:{userId}`、`easybi:query:index:ds:{datasetId}`；按前缀失效时 SREM 对侧索引，索引丢失时 fallback 为 `SCAN easybi:query:u:*:ds:{datasetId}:*`

> V1 无 `tenantId` 维度；Phase 4+ 多租户可在 Key 前追加 `{tenantId}:`（见 §1.3）。

### 6.3 缓存失效策略

| 策略 | 场景 | 阶段 | TTL/行为 |
|------|------|------|----------|
| **固定 TTL** | 数据更新有固定周期 (如 T+1) | MVP | dataset.cache_ttl |
| **手动刷新** | 用户点击刷新按钮 | MVP | 按 Key 即时删除 |
| **元数据变更** | 数据源 sync 后标记 schema_stale | Phase 2 | 按 source_id 批量删 Key |
| **CDC 触发** | binlog/wal 捕获源表变更 | Phase 4 (可选) | 按 source_id 批量删 Key |
| **智能预热** | 热门查询预加载 | Phase 4 (可选) | 动态 |

### 6.4 SQL生成器核心逻辑（Java）

> **v1.7 实现说明**：`easybi-query` / `easybi-metadata` 为纯 Java 类（无 `@Component`）；`QueryCache` 接口 + server 层 `RedisQueryCache`；Bean 由 `CoreBeansConfiguration` 装配。下列伪代码保留流程示意，类名与注入方式以仓库为准。

```java
// ============ 查询引擎入口（easybi-query，纯 Java）============
public class QueryEngine {

    private final PermissionGuard permissionGuard;
    private final SemanticResolver semanticResolver;
    private final ChartSQLBuilder sqlBuilder;
    private final SQLDialectResolver dialectResolver;
    private final AdapterFactory adapterFactory;
    private final ConnectionPoolManager poolManager;
    private final QueryCache queryCache;   // server: RedisQueryCache / NoOpQueryCache
    private final QueryCacheCoherency cacheCoherency;  // server: QueryCacheCoherencyService / NoOp
    private final ObjectMapper objectMapper;
    
    /**
     * 执行图表查询：权限注入 → 语义解析 → SQL → 方言 → 执行 → 转换
     */
    public ChartQueryResult executeChartQuery(ChartQueryRequest request) {
        
        // 1. 生成缓存 Key (含 tenantId + dataScopeHash)
        String cacheKey = CacheKeyGenerator.generate(request, SecurityUtils.currentUser());
        
        // 2. 捕获 generation（evict 与 in-flight put 竞态防护）
        QueryCacheCoherency.Snapshot gen = cacheCoherency.capture(request.datasetId(), userId);
        
        // 3. 尝试从 L2 缓存读取
        Optional<ChartQueryResult> cached = queryCache.get(cacheKey, ChartQueryResult.class);
        if (cached.isPresent()) {
            return cached.get(); // cacheHit 标记见 ChartQueryResult.success
        }
        
        // 4. 加载数据集定义
        DatasetEntity dataset = loadDataset(request.getDatasetId());
        DataSourceEntity ds = dataset.getDataSource();
        DataSourceAdapter adapter = adapterFactory.getAdapter(ds.getSourceType());
        
        // 4. 注入行级权限 WHERE 条件
        List<String> rlsClauses = permissionGuard.resolveRowLevelFilters(
            SecurityUtils.currentUser(), dataset);
        request.mergeFilters(rlsClauses);
        
        // 5. 语义层解析 → 基础 FROM 子句 (支持 sql/table/join_model)
        String baseFromSQL = semanticResolver.resolveBaseSQL(dataset);
        
        // 6. 生成图表 SQL
        String sql = sqlBuilder.build(baseFromSQL, dataset, request.getChartConfig());
        
        // 7. SQL 方言适配 (含 MEDIAN 等聚合函数)
        sql = dialectResolver.resolve(sql, ds.getSourceType());
        
        // 8. SQL 安全校验
        SqlExecutionGuard.validateForExecution(sql);
        
        // 9. 执行查询 (ConnectionPoolManager 借连接 + 30s 超时)
        long startTime = System.currentTimeMillis();
        QueryResult rawResult;
        try (PooledConnection conn = poolManager.borrow(ds.getId(), ds.getConfig())) {
            rawResult = adapter.executeQuery(
                conn, sql, request.getParams(), QueryOptions.defaults());
        }
        long elapsed = System.currentTimeMillis() - startTime;
        
        // 10. 结果转换 (quick_calc 同环比在 Phase 4 于此处二次计算)
        ChartQueryResult result = resultTransformer.transform(
            rawResult, request.getChartConfig());
        result.setQueryTimeMs(elapsed);
        
        // 11. 写入 L2 缓存（generation 未变才 put，见 §6.7）
        Integer ttl = dataset.getCacheTtl();
        if (ttl != null && ttl > 0
                && cacheCoherency.stillValid(gen, request.datasetId(), userId)) {
            queryCache.put(cacheKey, result, ttl);
        }
        
        // 12. 异步记录审计日志
        asyncLogQuery(request, sql, elapsed, rawResult.getRowCount(), false);
        
        return result;
    }
}

// ============ SQL 生成器 ============
@Slf4j
@Component
public class ChartSQLBuilder {
    
    /**
     * 将图表配置转换为 SQL
     *   dimensions → SELECT & GROUP BY
     *   measures + aggregation → SELECT (聚合函数，方言由 DialectResolver 处理)
     *   series → GROUP BY (额外分组维度)
     *   filters → WHERE / HAVING
     */
    public String build(String baseFromSQL, DatasetEntity dataset, ChartConfig config) {
        
        List<String> whereClauses = buildWhereClauses(config.getFilters());
        List<String> selectFields = new ArrayList<>();
        List<String> groupByFields = new ArrayList<>();
        
        // 维度字段
        for (DimensionConfig dim : config.getDimensions()) {
            String fieldExpr = resolveFieldExpression(dim, dataset);
            selectFields.add(fieldExpr + " AS \"" + dim.getDisplayName() + "\"");
            groupByFields.add(fieldExpr);
        }
        
        // 系列字段 (单个 DimensionConfig)
        if (config.getSeries() != null) {
            String fieldExpr = resolveFieldExpression(config.getSeries(), dataset);
            selectFields.add(fieldExpr + " AS \"" + config.getSeries().getDisplayName() + "\"");
            groupByFields.add(fieldExpr);
        }
        
        // 度量字段 + 聚合 (MEDIAN 等方言函数由 DialectResolver 后续替换)
        for (MeasureConfig measure : config.getMeasures()) {
            String aggExpr = buildAggregation(measure, dataset);
            selectFields.add(aggExpr + " AS \"" + measure.getAlias() + "\"");
        }
        
        StringBuilder sql = new StringBuilder();
        sql.append("SELECT ").append(String.join(",\n       ", selectFields));
        sql.append("\nFROM (\n  ").append(baseFromSQL).append("\n) AS _source");
        
        if (!whereClauses.isEmpty()) {
            sql.append("\nWHERE ").append(String.join("\n  AND ", whereClauses));
        }
        if (!groupByFields.isEmpty()) {
            sql.append("\nGROUP BY ").append(String.join(", ", groupByFields));
        }
        
        String having = buildHavingClause(config.getFilters());
        if (having != null) sql.append("\nHAVING ").append(having);
        
        if (config.getSort() != null && !config.getSort().isEmpty()) {
            List<String> orderParts = config.getSort().stream()
                .map(s -> "\"" + s.getFieldName() + "\" " + s.getOrder())
                .collect(Collectors.toList());
            sql.append("\nORDER BY ").append(String.join(", ", orderParts));
        }
        
        int limit = Math.min(
            config.getLimit() != null ? config.getLimit() : 10000,
            dataset.getRowLimit());
        sql.append("\nLIMIT ").append(limit);
        
        return sql.toString();
    }
    
    /** 计算字段：仅允许引用 schema_snapshot 白名单中的字段 */
    private String resolveFieldExpression(DimensionConfig dim, DatasetEntity dataset) {
        if (dim.isCalculated()) {
            return FormulaParser.parse(dim.getFormula(), dataset.getSchemaSnapshot());
        }
        return dim.getFieldName();
    }
    
    /** 聚合表达式 (方言无关占位，由 SQLDialectResolver 最终替换) */
    private String buildAggregation(MeasureConfig measure, DatasetEntity dataset) {
        String field = resolveFieldExpression(measure, dataset);
        return measure.getAggregation().toUpperCase() + "(" + field + ")";
    }
}
```

### 6.5 查询并发控制

仪表盘批量查询时，需防止连接池被打满：

```java
@Component
public class QueryConcurrencyLimiter {

    private final Semaphore globalSemaphore = new Semaphore(50);

    /** 单用户并发限制 (Guava Cache<userId, Semaphore>) */
    public <T> T execute(String userId, Supplier<T> query) throws InterruptedException {
        Semaphore userSem = userSemaphores.get(userId, () -> new Semaphore(5));
        globalSemaphore.acquire();
        userSem.acquire();
        try {
            return query.get();
        } finally {
            userSem.release();
            globalSemaphore.release();
        }
    }
}
```

| 限流维度 | 限制 | 说明 |
|----------|------|------|
| 全局并发查询 | 50 | 保护外部数据源 |
| 单用户并发 | 5 | 防止单用户刷接口 |
| 单仪表盘批量 | 20 Widget 并行，超出排队 | `POST /query/dashboard/:id` |

### 6.6 FormulaParser 安全规范

计算字段 `formula` 是高风险注入点，FormulaParser 采用**白名单表达式语法**：

```
允许:
  - 字段引用: [field_name]  (须存在于 schema_snapshot)
  - 运算符: + - * / ()
  - 函数: ROUND, ABS, CONCAT, DATE_FORMAT, IF (固定列表)
禁止:
  - 子查询、JOIN、分号、注释 (--  /*)
  - 任何 DML/DDL 关键字
```

解析流程：`formula` → AST → 校验字段白名单 → 生成 SQL 片段（非字符串拼接）。

### 6.7 缓存失效补充

由 `QueryCacheInvalidator` + `RedisQueryCache.evictByPrefix` 执行（dev 无 Redis 时为 `NoOpQueryCache` 空操作）：

| 触发事件 | 失效策略 | 调用方 |
|----------|----------|--------|
| 用户 `data_scope` / 角色变更 | `evictByUser(userId)` → 前缀 `easybi:query:u:{userId}:` | 用户/角色 Service |
| 资源 ACL 变更 | 受影响用户的 `evictByUser` | `ResourceAccessService` |
| 数据集变更 | `evictDataset(datasetId)` → 索引前缀 `easybi:query:ds:{datasetId}:` + SCAN fallback | `DatasetService` |
| 数据源 update/delete | `evictAfterDataSourceMutation(datasetIds)`：按关联 dataset 失效 + 全局 `easybi:query:` sweep | `DataSourceService` |
| 仪表盘 save / layout patch / rollback / delete | `evictAfterDashboardMutation`：涉及 chart 的 dataset 失效 + 全局 sweep（**含无 chart 的删除**） | `DashboardCrudService` 等 |
| dataset `cache_ttl` 设为 0 | 跳写 L2，仅 L1 | `QueryEngine` |
| 连接池 `evictPool` | 仅回收 Hikari 连接，**不**单独删 query cache（数据源变更已联动 evict） | `ConnectionPoolManager` |

**Generation 一致性（`QueryCacheCoherency`，2026-07）：**

evict 与 in-flight 查询存在竞态：线程 A cache miss 执行 SQL 期间，线程 B 触发 `QueryCacheInvalidator` 删 key，A 完成后仍可能 `put` 过期结果。对策：

1. `QueryEngine.executeResolvedBase` 查询前 `capture(datasetId, userId)` 记录 global / dataset / user 三代计数；
2. `QueryCacheInvalidator` 在 `evictByPrefix` 前 `bumpGlobal` / `bumpDataset` / `bumpUser`；
3. put 前 `stillValid(snapshot, ...)`，generation 已变则**跳过 put**（结果仍返回给当前请求）。

| 实现 | 介质 | 多实例 |
|------|------|--------|
| `QueryCacheCoherencyService` | Redis `INCR easybi:query:gen:*` | ✅ 跨实例 |
| 同上（无 Redis） | 进程内 `AtomicLong` | ❌ 单 JVM |

接口定义在 `easybi-query`（`QueryCacheCoherency` / `NoOpQueryCacheCoherency`）；server 层 `CoreBeansConfiguration` 装配。dev 无 Redis 时 L2 为 `NoOpQueryCache`（不存结果），generation 仍可用于未来启用 L2 或单测。

**执行前 SQL 网关（`SqlExecutionGuard`，2026-07 审计加固）：**

| 阶段 | 组件 | 说明 |
|------|------|------|
| 快速模式 | `SQLInjectionGuard` | 空字节、堆叠语句（分号后仍有 SQL）、`/*` `*/` `XP_` `EXEC` |
| AST | `SqlQueryValidator.validateSelectOnly` | 单条 SELECT + 关键字黑名单 |
| 统一入口 | `SqlExecutionGuard.validateForExecution` | `QueryEngine`、`AdHocQueryExecutor` 执行前调用 |

保存时与每次 `SemanticResolver` resolve 仍校验 base SQL；图表字段/过滤值经 `ChartConfigSanitizer` 白名单。JDBC 层仍为 `Statement` 字符串执行（参数化绑定为后续 Phase）。

### 6.8 SemanticResolver（MVP 伪代码）

```java
@Component
public class SemanticResolver {

    /** 根据 dataset_type 生成 ChartSQLBuilder 的基础 FROM 子句 */
    public String resolveBaseSQL(DatasetEntity dataset) {
        switch (dataset.getDatasetType()) {
            case SQL_QUERY:
                return dataset.getQueryConfig().getSql();
            case TABLE:
                String schema = dataset.getQueryConfig().getSchema();
                String table  = dataset.getQueryConfig().getTable();
                return "SELECT * FROM " + quote(schema) + "." + quote(table);
            case JOIN_MODEL:  // Phase 3
                return buildJoinSQL(dataset);
            case UNION:       // Phase 3
                return buildUnionSQL(dataset.getQueryConfig());
            default:
                throw new UnsupportedDatasetTypeException(dataset.getDatasetType());
        }
    }
}
```

**table 类型 query_config 示例：**

```json
{ "schema": "public", "table": "orders" }
```

### 6.9 查询应用层与并发限流

Controller **直接注入** `service/query/` 子服务（无 Facade）。批量查询与单图查询分工如下：

| 类 | 职责 | 典型调用方 |
|----|------|------------|
| `ChartQueryService` | 单图查询、预览、导出校验 | `QueryController`、`ExportService` |
| `DashboardQueryService` | 认证态仪表盘批量查询 | `QueryController` |
| `PublishedDashboardQueryService` | 公开链接盘鉴权与查数（`requirePublishedMetadataAccess` / `queryPublishedDashboard`） | `PublicQueryController`、`PublicDashboardController`、`JwtWebSocketHandshakeInterceptor`、`DashboardSubscribeAuthorizer` |
| `ChartQueryExecutor` | 单图执行（需登录 + 数据集/数据源 ACL） | 上述 Service |
| `ChartQuerySupport` | 请求构建、baseSql、审计 | 上述 Service |
| `QueryConcurrencyLimiter` | 按数据源 `sourceId` Semaphore 限流 | `ChartQueryExecutor` |

```java
// ChartQueryExecutor：限流 + QueryEngine
public ChartQueryResult execute(ChartQueryRequest request) {
    // ... 加载 dataset / datasource、校验 ACL ...
    return concurrencyLimiter.runWithLimit(source.getId(), maxPool, () -> {
        ChartQueryResult result = queryEngine.executeResolvedBase(...);
        chartQuerySupport.auditQuery(tenantId, userId, request, result, null);
        return result;
    });
}

// DashboardQueryService：批量，单图失败写入 error 不中断整批
public List<ChartQueryResult> queryDashboard(String dashboardId, ...) {
    resourceAccessService.requireDashboardView(...);
    return executeBatch(dashboardId, ..., false, tenantId);
}
```

公开链接与认证态批量查询均走同一执行链：Cache Key 含真实 `userId` 与 `dataScopeHash`；行级权限按登录用户 `data_scope` 注入（admin 角色 `skipRowLevel` 除外，见 10.5）。

---

## 七、前端架构设计

### 7.1 组件树

```
App
├── Layout
│   ├── Sidebar (侧边栏导航)
│   │   ├── DataSourceList (数据源管理)
│   │   ├── DatasetList (数据集管理)
│   │   ├── DashboardList (仪表盘列表)
│   │   └── SystemSettings (系统设置)
│   └── MainContent
│       ├── DashboardDesigner (仪表盘设计器) ⭐核心
│       │   ├── Toolbar (DesignerToolbar)
│       │   ├── ComponentPanel (左侧组件面板)
│       │   ├── DashboardGrid (react-grid-layout 画布) ⭐
│       │   │   └── renderDashboardGridWidget → widgets/* (chart / filter / text …)
│       │   └── DesignerConfigPanel (右侧配置)
│       │
│       ├── DashboardViewer / PublicDashboardPage (查看器 + useDashboardRuntime)
│       ├── DatasetPage (列表 + DatasetFormModal)
│       └── DataSourcePage / OperationAuditPage / …
```

### 7.2 前端工程目录结构

> **v1.7 对齐**（2026-06）：与仓库 `easybi-frontend/src` 一致。图表 Plugin 在 `plugins/charts/`（非 `config/chart-registry.ts`）；设计器 store 在 `stores/dashboard/*`；TanStack Query key 集中在 `api/queryKeys.ts`；大页面已拆子模块（见 [§21.6](#216-前端大页面拆分2026-06)）。

```
easybi-frontend/
├── package.json
├── vite.config.ts
├── tsconfig.json
├── index.html
│
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── routes/
    │   └── RouteGuards.tsx               # 路由守卫、权限
    │
    ├── layouts/
    │   └── AppLayout.tsx                 # 登录后主布局（侧栏 + Outlet）
    │
    ├── api/                              # 接口层 + Query Key 工厂 ⭐
    │   ├── request.ts                    # Axios + Cookie/JWT 拦截器
    │   ├── queryKeys.ts                  # TanStack Query key + invalidate* helper ⭐
    │   ├── auth.ts
    │   ├── user.ts / role.ts
    │   ├── datasource.ts / dataset.ts
    │   ├── dashboard.ts / publicDashboard.ts
    │   ├── query.ts                      # 单图/批量查询
    │   ├── export.ts / audit.ts
    │   ├── permission.ts
    │   └── ...
    │
    ├── hooks/
    │   ├── useDashboardRuntime.ts        # 查看器/公开页：筛选、queryBody、queryMap ⭐
    │   ├── useDashboardWebSocket.ts      # STOMP 订阅仪表盘变更
    │   ├── useDesignerSelectors.ts       # 设计器 useShallow 分片 selector ⭐
    │   ├── useFilterFieldValues.ts
    │   └── useChartPreview.ts            # 遗留预览（设计器已优先 queryMap）
    │
    ├── stores/
    │   ├── useDashboardStore.ts          # 薄组合层，re-export dashboard 分片 ⭐
    │   ├── dashboard/                    # 设计器 Zustand 分片
    │   │   ├── types.ts
    │   │   ├── sliceBuilders.ts          # sliceCache（LRU）+ captureSlice
    │   │   ├── layoutActions.ts
    │   │   ├── widgetActions.ts
    │   │   ├── interactionActions.ts
    │   │   └── historyHelpers.ts
    │   └── useAuthStore.ts
    │
    ├── components/
    │   ├── charts/
    │   │   └── ChartWidget.tsx           # 按 chartType 异步 loadChartPlugin ⭐
    │   ├── dashboard/
    │   │   ├── DashboardGrid.tsx         # react-grid-layout 壳层
    │   │   ├── FilterWidgetBody.tsx
    │   │   ├── DrillBreadcrumb.tsx
    │   │   └── grid/                     # 网格 Widget 渲染 ⭐
    │   │       ├── gridWidgetContext.ts  # GridWidgetRenderContext 类型
    │   │       ├── DashboardGridWidget.tsx   # type → renderer 分发
    │   │       ├── DragCard.tsx / gridUtils.ts
    │   │       └── widgets/
    │   │           ├── staticGridWidgets.tsx  # text/image/divider/web/tab/filter
    │   │           └── chartGridWidget.tsx    # 图表 + 下钻 + ChartWidget
    │   ├── query/QueryErrorAlert.tsx
    │   ├── ResourceAclDrawer.tsx
    │   ├── ResizablePanel.tsx
    │   └── NoPermissionCard.tsx
    │
    ├── plugins/charts/                   # 图表 Plugin 注册表 ⭐
    │   ├── registry.ts                   # loadChartPlugin 动态 import + 预加载
    │   ├── types.ts
    │   ├── *Plugin.tsx / *Option.ts      # bar/line/table/kpi/...
    │   └── README.md
    │
    ├── types/                            # datasource / dataset / dashboard / chart / audit ...
    ├── utils/                            # validateDashboard、designerChartDraft、drillDown ...
    ├── constants/                        # permissions 等
    │
    └── pages/
        ├── login/
        │   ├── LoginPage.tsx
        │   └── ChangePasswordPage.tsx
        │
        ├── datasource/
        │   └── DataSourcePage.tsx        # CRUD + 元数据 Tree 浏览
        │
        ├── dataset/                      # 大页面拆分 ⭐
        │   ├── DatasetPage.tsx           # 编排层（Card + 子组件组装）
        │   ├── useDatasetPageActions.ts  # Query / Mutation / ACL 状态
        │   ├── DatasetListTable.tsx      # 列表 + 预览 Table
        │   ├── DatasetFormModal.tsx      # 新建/编辑表单（多 datasetType）
        │   └── datasetFormUtils.ts       # normalizeDatasetSubmit
        │
        ├── dashboard/                    # 仪表盘模块 ⭐
        │   ├── DashboardListPage.tsx
        │   ├── DashboardDesignerPage.tsx # /dashboards/:id/design
        │   ├── DashboardViewerPage.tsx
        │   ├── PublicDashboardPage.tsx
        │   ├── ChartWidget.tsx           # re-export → components/charts/ChartWidget
        │   ├── dashboardLayout.ts        # defaultLayout、syncLayoutWidgets
        │   └── designer/                 # 设计器右/左面板
        │       ├── ComponentPanel.tsx
        │       ├── DesignerConfigPanel.tsx
        │       ├── DesignerFilterPanel.tsx
        │       ├── DesignerInteractionPanel.tsx
        │       ├── DesignerToolbar.tsx
        │       ├── DesignerVersionHistoryDrawer.tsx
        │       ├── ChartFieldBinder.tsx
        │       ├── DatasetFieldPanel.tsx
        │       └── ...
        │
        ├── export/
        │   └── ExportTasksPage.tsx
        │
        └── admin/
            ├── UserAdminPage.tsx
            ├── RoleAdminPage.tsx
            ├── OperationAuditPage.tsx    # 编排层（Tabs + 查询）
            └── operationAudit/           # 审计页拆分 ⭐
                ├── constants.ts          # 操作类型、formatAuditRange
                ├── OperationAuditFilters.tsx
                ├── QueryAuditFilters.tsx
                └── auditColumns.tsx
```

#### 7.2.1 大页面拆分约定（v1.7）

| 模块 | 页面入口 | 下沉子模块 | 原则 |
|------|----------|------------|------|
| **数据集** | `pages/dataset/DatasetPage.tsx` | `useDatasetPageActions`、`DatasetListTable`、`DatasetFormModal`、`datasetFormUtils` | 页面只做布局；Query/Mutation 进 hook；表单/表格独立 |
| **网格 Widget** | `components/dashboard/grid/DashboardGridWidget.tsx` | `gridWidgetContext`、`widgets/staticGridWidgets`、`widgets/chartGridWidget` | 按 widget.type 分发；图表与装饰组件分离 |
| **审计** | `pages/admin/OperationAuditPage.tsx` | `operationAudit/*` | 筛选栏、列定义、常量与页面编排分离 |

**Query Key 约定**：新增页面/query 时优先在 `api/queryKeys.ts` 增加 factory，失效用 `invalidate*` helper，避免裸字符串 `['xxx']` 散落（与 [§21.6](#216-前端大页面拆分2026-06) 一致）。

**设计器性能**：`DashboardDesignerPage` 通过 `useDesignerSelectors`（`useShallow`）订阅 layout/interaction 分片，减少 grid 拖拽时的无关重渲染。

### 7.3 图表 Plugin 架构

> **实现现状（Phase 1）** 见仓库 `easybi-frontend/src/plugins/charts/`。下述 TypeScript 为 **Phase 2 设计器** 目标接口；当前已落地精简版。

#### 7.3.1 当前实现（Phase 1）

```typescript
// easybi-frontend/src/plugins/charts/types.ts

export interface ChartPlugin {
  type: ChartType;           // bar | line | pie | table | kpi
  label: string;             // 下拉显示名
  editor: { showDimensions: boolean; showMeasures: boolean };
  defaultConfig(): ChartConfig;
  View: ComponentType<ChartViewProps>;  // 查看页渲染
  buildOption?: (config, data) => EChartsOption;  // 仅 ECharts 类
}

// registry.ts — 注册 bar/line/pie/table/kpi，对外：
// getChartPlugin(type) | chartTypeOptions() | defaultChartConfig(type)
```

| 组件 | 职责 |
|------|------|
| `components/charts/ChartWidget` | `loadChartPlugin` 异步加载 + `plugin.View` 渲染 |
| `pages/dashboard/ChartWidget` | 兼容 re-export |
| `ChartEditorPanel` | 编辑页表单，读 `plugin.editor` |
| `createEchartsPlugin` | 工厂：bar/line/pie |
| `tablePlugin` / `kpiPlugin` | 独立 `View`（antd Table / Statistic） |

扩展说明：`easybi-frontend/src/plugins/charts/README.md`。

#### 7.3.2 目标接口（Phase 2 设计器）

```typescript
// 愿景：校验、默认尺寸、分类、图标等 — Phase 2 再补齐
export interface ChartPluginV2 {
  type: ChartType;
  validate(config: ChartConfig): ValidationResult;
  buildOption(config: ChartConfig, data: ChartQueryResult): EChartsOption;
  // + defaultSize, category, icon, maxMeasures ...
}
```

**设计器实时预览优化（Phase 2）：**

- 字段拖拽触发查询：`debounce 500ms` + `AbortController` 取消上一次请求
- 样式变更（颜色/标题）：仅更新 store，不重新查询
- 设计态与查看态分离 TanStack Query `queryKey`

### 7.4 核心技术栈

| 层级 | 技术 | 说明 |
|------|------|------|
| **框架** | React 18 + TypeScript | 生态丰富，社区活跃 |
| **UI组件库** | Ant Design 5.x | 企业级中后台最佳选择 |
| **图表库** | ECharts 5.x + echarts-wordcloud | 趋势/对比/占比类图表 |
| **透视表** | @antv/s2 | 行列交叉聚合，替代 heatmap 方案 |
| **拖拽布局** | react-grid-layout | 12列栅格，响应式 |
| **拖拽交互** | @dnd-kit/core | 字段映射拖拽 |
| **状态管理** | Zustand + TanStack Query | 轻量 + L1 缓存 (staleTime 30s) |
| **构建工具** | Vite 5.x | 极快的开发体验 |

---

## 八、后端服务设计（Spring Boot）

### 8.1 Maven多模块工程结构

```
EasyBI/                              # Monorepo 根目录
├── pom.xml                          # 根 POM + Maven Wrapper (mvnw)
├── easybi-common/                   # 公共模块
├── easybi-metadata/                 # 外部数据源 Adapter + 连接池（已拆分 ✅）
├── easybi-query/                    # QueryEngine / ChartSQLBuilder / QueryCache 契约（已拆分 ✅）
├── easybi-server/                   # Spring Boot Web 服务 + validation/layout|security
│   └── src/main/resources/
│       ├── application.yml
│       └── db/migration/            # Flyway 迁移脚本（按 vendor 分子目录）⭐
│           ├── mysql/
│           │   └── V1__baseline_schema.sql
│           ├── postgresql/ …
│           ├── oracle/ …
│           └── sqlserver/ …
├── easybi-frontend/                 # React + Vite 前端
│   ├── package.json
│   └── src/
├── scripts/
│   ├── dev.sh / dev.ps1             # 本地开发（MySQL + 应用）
│   └── ci-build.sh                  # CI 构建入口
├── sql/README.md                    # 说明: 迁移由 Flyway 管理
├── Makefile
├── .env.example
└── docs/
    └── architecture.md
```

**Maven 子模块（v1.7 已拆分 metadata + query，详见 [§22.1](#221-maven-子模块拆分)）**

| 模块 | 状态 | 职责 |
|------|------|------|
| `easybi-metadata` | ✅ 已拆分 | `AdapterFactory`、`*Adapter`、`ConnectionPoolManager`、元数据 JDBC 浏览 |
| `easybi-query` | ✅ 已拆分 | `QueryEngine`、`ChartSQLBuilder`、`BaseSqlResolver`、`PermissionGuard`、`QueryCache` 契约 |
| `easybi-server` | ✅ | REST、RBAC、Flyway、`validation/layout|security`、`CoreBeansConfiguration` |

**模块职责（与 8.1 原设计对应）：**

```
easybi-common/                       # 🔧 公共模块
│   └── com/easybi/common/
│       ├── constant/                # 全局常量
│       ├── enums/                   # 枚举定义
│       ├── exception/               # 全局异常体系
│       ├── result/                  # 统一响应体 R<T>
│       └── util/                    # 工具类

easybi-metadata/                     # 🔌 外部数据源（纯 Java，无 Spring 注解）
│   └── com/easybi/core/adapter/     # AdapterFactory、ConnectionPoolManager、*Adapter

easybi-query/                        # 🧠 查询引擎（纯 Java，无 Spring 注解）
│   └── com/easybi/query/
│       ├── QueryEngine、ChartSQLBuilder、PermissionGuard
│       └── cache/                   # QueryCache、QueryCacheCoherency 接口、CacheKeyGenerator

easybi-server/                       # 🌐 Web 应用模块
│   └── com/easybi/server/
│       ├── validation/
│       │   ├── layout/              # DashboardSaveValidator、LayoutConfigValidator
│       │   └── security/            # JdbcUrlHostValidator、UrlSecurityValidator 等
│       ├── config/CoreBeansConfiguration.java   # 装配 query/metadata Bean + RedisQueryCache + QueryCacheCoherency
│       ├── controller/              # REST（直接注入子 Service）
│       ├── service/
│       │   ├── query/               # ChartQueryService、DashboardQueryService 等
│       │   └── dashboard/           # DashboardCrud/Publish/Trash/Version + Support
│       ├── mapper/                  # MyBatis-Plus
│       └── entity/
```

**架构形态（v1.7）**：前后端分离；后端为 **REST + Controller → Service → Mapper/QueryEngine** 分层，**不是**经典服务端 MVC（无 JSP/Thymeleaf View）。前端为 React 组件 + Zustand/TanStack Query。

### 8.2 适配器工厂（策略模式 + server 装配）

```java
// easybi-metadata：构造时注册内置适配器，由 CoreBeansConfiguration 注册为 Bean
public class AdapterFactory {

    private final Map<DataSourceType, DataSourceAdapter> adapterMap;

    public AdapterFactory() {
        List<DataSourceAdapter> adapters = List.of(
                new MySQLAdapter(), new PostgreSQLAdapter(),
                new OracleAdapter(), new SqlServerAdapter(),
                new GenericJdbcAdapter());
        this.adapterMap = adapters.stream()
            .collect(Collectors.toMap(DataSourceAdapter::getType, Function.identity()));
    }
    
    public DataSourceAdapter getAdapter(DataSourceType type) {
        DataSourceAdapter adapter = adapterMap.get(type);
        if (adapter == null) {
            throw new UnsupportedDataSourceException("不支持的数据源类型: " + type);
        }
        return adapter;
    }
}
```

### 8.3 核心API接口设计

```
# ==================== 数据源管理 ====================
POST   /api/v1/datasources              # 创建数据源
GET    /api/v1/datasources              # 数据源列表
GET    /api/v1/datasources/:id          # 数据源详情
PUT    /api/v1/datasources/:id          # 更新数据源
DELETE /api/v1/datasources/:id          # 删除数据源
POST   /api/v1/datasources/:id/test     # 测试连接
GET    /api/v1/datasources/:id/schemas  # 获取Schema列表
GET    /api/v1/datasources/:id/tables   # 获取表列表
GET    /api/v1/datasources/:id/tables/:table/columns  # 获取字段列表

# ==================== 数据集管理 ====================
POST   /api/v1/datasets                 # 创建数据集
GET    /api/v1/datasets                 # 数据集列表
GET    /api/v1/datasets/:id             # 数据集详情(含字段)
PUT    /api/v1/datasets/:id             # 更新数据集（需 dataset:manage + 资源 ACL edit/manage）
DELETE /api/v1/datasets/:id             # 删除数据集（同上写保护）
POST   /api/v1/datasets/:id/preview     # 预览数据
GET    /api/v1/datasets/:id/fields/:fieldName/values  # 筛选器字段去重值

# ==================== 仪表盘管理 ====================
POST   /api/v1/dashboards               # 创建仪表盘
GET    /api/v1/dashboards               # 仪表盘列表
GET    /api/v1/dashboards/:id           # 仪表盘详情(含布局+图表+version)
PUT    /api/v1/dashboards/:id           # 保存仪表盘(全量, 需传 version, 冲突返回 409)
PATCH  /api/v1/dashboards/:id/layout    # 仅更新 layout (Phase 2, 需 version, 不 upsert chart)
DELETE /api/v1/dashboards/:id           # 软删除仪表盘（设 deleted_at；已发布则取消发布并清空 publish_token）；@Audited dashboard.delete
GET    /api/v1/dashboards/trash         # 回收站列表（dashboard:manage）
POST   /api/v1/dashboards/:id/restore   # 从回收站恢复；@Audited dashboard.restore
DELETE /api/v1/dashboards/:id/purge     # 彻底删除（bi_chart、版本快照、仪表盘行）；@Audited dashboard.purge
       # 定时任务：easybi.dashboard.trash.retention-days（默认 30 天）自动 purge 超期条目
POST   /api/v1/dashboards/:id/publish   # 发布；body 可选 expiresInDays
POST   /api/v1/dashboards/:id/publish-token/rotate  # 轮换 token；body 同上
GET    /api/v1/dashboards/:id/versions  # 版本历史 (Phase 3)

# GET /dashboards/:id 响应结构 ⭐
# {
#   "id": "...",
#   "name": "销售仪表盘",
#   "version": 3,
#   "layoutConfig": { "grid": {...}, "widgets": [...] },   // 布局 SSOT
#   "themeConfig": {...},
#   "charts": [                                              // bi_chart 行，按 widget.refId 关联
#     {
#       "id": "chart-uuid-001",       // = widget.refId
#       "widgetId": "w-001",          // = widget.id
#       "chartType": "bar",
#       "title": "月度销售",
#       "config": { "chartType": "bar", "dimensions": [...], "measures": [...] }
#     }
#   ]
# }
# filter/text 类 Widget 仅存在于 layoutConfig.widgets，不在 charts 数组中

# PUT /dashboards/:id 请求体 ⭐ (全量保存, version 乐观锁)
# {
#   "version": 3,
#   "name": "销售仪表盘",
#   "description": "月度概览",
#   "layoutConfig": { "grid": {...}, "widgets": [...] },
#   "themeConfig": { "primaryColor": "#1677ff" },
#   "charts": [
#     {
#       "id": "chart-uuid-001",
#       "widgetId": "w-001",
#       "datasetId": "dataset-uuid",
#       "chartType": "bar",
#       "title": "月度销售",
#       "config": { "chartType": "bar", "dimensions": [...], "measures": [...] }
#     }
#   ]
# }
# 成功响应: { "id": "...", "version": 4 }
# 版本冲突: 409 Conflict

# ==================== 图表数据查询 ⭐ ====================
POST   /api/v1/query/chart              # body: { "chartId" } — config 仅服务端 bi_chart 加载
POST   /api/v1/dashboards/:id/unpublish # 取消发布（清空 publish_token / publish_token_expires_at，公开链接失效）
POST   /api/v1/query/dashboard/:id      # 仪表盘批量查询 (body: { widgetIds?: [] })；单图失败项带 error，不阻断整页
POST   /api/v1/query/sql                # 自定义 SQL (Phase 3, 仅 admin + 只读沙箱数据源)
GET    /api/v1/query/cache/clear        # 清除查询缓存 (按 source_id 或全局)

# ==================== 导出接口（已实现 Excel 同步/异步 + 任务下载） ====================
POST   /api/v1/export/chart/:id/excel              # 同步 Excel
POST   /api/v1/export/chart/:id/excel/async       # 异步 Excel 任务
GET    /api/v1/export/tasks                       # 当前用户任务列表
GET    /api/v1/export/tasks/:id                   # 任务详情
GET    /api/v1/export/tasks/:id/download          # 下载已完成文件（租户+用户隔离）
# Phase 2+：image/csv/PDF、dashboard 级导出
POST   /api/v1/export/chart/:id/image        # Phase 2 — 导出图表图片 (同步)
POST   /api/v1/export/chart/:id/csv          # Phase 2 — 导出图表数据 CSV (同步)
POST   /api/v1/export/dashboard/:id/pdf      # Phase 3 — 小报表同步 PDF

# ==================== 公开链接 (Phase 3) ====================
GET    /api/v1/public/dashboards/:publishToken        # 发布盘元数据（layout + charts）；需 JWT
GET    /api/v1/public/dashboards/:publishToken/datasets/:datasetId/fields/:fieldName/values
       # 公开盘筛选器字段值；需 JWT + 仪表盘读 ACL；字段须在 layout 白名单（DashboardFilterFieldPolicy）
POST   /api/v1/public/dashboards/:publishToken/query  # 公开链接盘批量查询；需 JWT + 资源 ACL
       # PublishedDashboardAccess 解析 token → requirePublishedMetadataAccess / queryPublishedDashboard
       # 与认证态同链查数；单图失败项带 error，不阻断整页；正常注入 data_scope
       # Spring Security：/api/v1/public/** 无 permitAll，未登录返回 401

# ==================== 权限管理 ====================
POST   /api/v1/auth/login              # 用户登录
POST   /api/v1/auth/refresh            # 刷新Token
GET    /api/v1/permissions/subjects    # ACL 授权用：用户/角色下拉；@RequireAclSubjectsList（无 resourceId → 任一 *:manage；有 resourceId → 资源 manage ACL）
POST   /api/v1/permissions             # 资源 ACL 授权 (bi_resource_permission)
GET    /api/v1/permissions             # 列出某资源 ACL；query: resourceType, resourceId
DELETE /api/v1/permissions/:id         # 撤销资源 ACL
# 注：用户/角色 CRUD（POST/PUT /users、POST /roles）为 Phase 4+ 规划；dev 演示账号由 DevSeedUserBootstrap 提供，prod 须自行建用户

# ==================== 审计 (Phase 4, 需 audit:view) ====================
GET    /api/v1/audit/operations        # 操作审计分页；query: page,size,action,userId,resourceType,success,from,to
GET    /api/v1/audit/queries           # 查询审计分页；query: page,size,userId,chartId,datasetId,failedOnly,from,to
       # 前端 /admin/audit：Tabs「操作审计 / 查询审计」+ 日期范围筛选
       # 写入：@Audited AOP → bi_audit_log；ChartQuerySupport → QueryAuditService → bi_query_log（异步）
```

---

## 九、核心数据流设计

### 9.1 仪表盘加载完整数据流

```
  用户                前端                后端                数据库/Redis        外部数据源
  ───                ───                 ───                 ───               ───
  
  │ 打开仪表盘         │                   │                   │                 │
  │──────────────────▶│                   │                   │                 │
  │                   │ GET /api/v1/      │                   │                 │
  │                   │ dashboards/:id    │                   │                 │
  │                   │──────────────────▶│                   │                 │
  │                   │                   │ SELECT FROM       │                 │
  │                   │                   │ bi_dashboard +    │                 │
  │                   │                   │ bi_chart          │                 │
  │                   │                   │──────────────────▶│                 │
  │                   │                   │ ◀──────────────────│                 │
  │                   │                   │                   │                 │
  │                   │   { id, name,     │                   │                 │
  │                   │     version,      │                   │                 │
  │                   │     layoutConfig, │                   │                 │
  │                   │     charts[] }    │                   │                 │
  │                   │ ◀─────────────────│                   │                 │
  │                   │                   │                   │                 │
  │                   │ ① 解析layout配置  │                   │                 │
  │                   │ ② 初始化grid布局  │                   │                 │
  │                   │ ③ 渲染Widget骨架 │                   │                 │
  │                   │                   │                   │                 │
  │                   │ ┌─ 批量查询图表数据 ─────────────────┐ │                 │
  │                   │ │ POST /api/v1/query/dashboard/:id   │ │                 │
  │                   │ │───────────────────────────────────▶│ │                 │
  │                   │ │                                   │ │                 │
  │                   │ │     并发执行 (QueryConcurrencyLimiter ≤20) │ │                 │
  │                   │ │  ┌─ Chart-1: 查缓存(Redis) ────┐  │ │                 │
  │                   │ │  │ ✅ 命中 → 直接返回          │  │ │                 │
  │                   │ │  └────────────────────────────┘  │ │                 │
  │                   │ │  ┌─ Chart-2: 查缓存 ❌未命中 ──┐  │ │                 │
  │                   │ │  │ → SQL生成 → 数据源适配器  ───│──│──▶ MySQL/PG    │
  │                   │ │  │ → 结果转换 → 写入Redis      │  │ │                 │
  │                   │ │  └────────────────────────────┘  │ │                 │
  │                   │ │                                   │ │                 │
  │                   │ │  { results: [Chart1,Chart2,...] } │ │                 │
  │                   │ │ ◀─────────────────────────────────│ │                 │
  │                   │ └────────────────────────────────────┘ │                 │
  │                   │                   │                   │                 │
  │                   │ ④ EChartsBridge │                   │                 │
  │                   │    → 转换为ECharts option               │                 │
  │                   │    → 各图表组件渲染                      │                 │
  │                   │                   │                   │                 │
```

### 9.2 拖拽编排图表数据流

```
① 从ComponentPanel拖拽"柱状图"到Canvas
   → onDrop → 计算网格坐标 → store.addWidget()

② 用户点击新图表 → 右侧ConfigPanel展开
   → 选择数据集 → 加载字段列表

③ DataMappingPanel显示字段列表
   → 拖拽字段到维度/度量区
   → 触发实时预览查询 POST /api/v1/query/chart
   → EChartsBridge.buildOption → Canvas实时更新

④ 用户调整样式（颜色/标题等）
   → store.updateWidgetStyle → Canvas更新(不重新查询)

⑤ 用户继续拖拽其他图表，重复①~④

⑥ 点击"保存"→ PUT /api/v1/dashboards/:id (携带 version, 成功返回新 version)
```

### 9.3 组件联动（Cross-Filtering）

```
场景：仪表盘上有3个图表
┌──────────────────┐ ┌──────────────────┐ ┌──────────────────┐
│ 饼图-地区分布      │ │ 柱状图-月度销售   │ │ 明细表-订单列表   │
│ (联动源)          │ │ (联动目标1)      │ │ (联动目标2)      │
└──────────────────┘ └──────────────────┘ └──────────────────┘

① 用户点击饼图中的"华东"扇区
   → store.linkageFilter = { sourceChartId, fieldName, value }
   → 运行时读取源 widget.linkageOutput + linkageScope
   → linkageScope=all 且无规则：除源图外全部图表附加 WHERE
   → linkageScope=explicit：仅规则中 targetWidgetId 对应图表附加 WHERE

② 用户点击空白区域 → 取消联动 → 所有图表恢复

③ 联动拓扑管理（防止持久化环）：
   - 维护 linkageOutput 有向图
   - 保存/设计器配置时 DFS 环检测
   - 运行时单次点击 1-hop（不链式传递）；无 maxDepth 限制
```

---

## 十、安全架构设计

### 10.1 多层安全防护体系

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        🛡️ 安全防护层次                                    │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  第1层: 网络防护                                                        │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │ Nginx反向代理 → HTTPS强制 → IP白名单 → 速率限制(rate limit)      │   │
│  │ CORS严格配置 → CSP内容安全策略 → X-Frame-Options(防点击劫持)     │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                                                         │
│  第2层: 认证授权 (Spring Security + JWT 多角色 RBAC)                    │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │  JWT (Access Token 30min + Refresh Token 7d)                    │   │
│  │  RBAC: 用户 *──* 角色 → 权限 + bi_resource_permission 资源 ACL   │   │
│  │  admin: [*]                                                      │   │
│  │  analyst: [dashboard:*, dataset:read, datasource:read]           │   │
│  │  viewer: [dashboard:view]                                        │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                                                         │
│  第3层: SQL注入防护                                                    │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │  SQLInjectionGuard:                                               │   │
│  │  ① 参数化查询 (PreparedStatement)，禁止字符串拼接                  │   │
│  │  ② 白名单校验：字段名必须存在于dataset.schema_snapshot中           │   │
│  │  ③ 黑名单过滤：阻断 DROP/ALTER/TRUNCATE/INSERT/UPDATE/DELETE      │   │
│  │  ④ SQL解析：JSqlParser解析AST，验证只包含SELECT语句               │   │
│  │  ⑤ 超时控制：查询超过30s自动kill                                  │   │
│  │  ⑥ 行数限制：强制 LIMIT ≤ 50000                                   │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                                                         │
│  第4层: 数据权限 (行级控制, QueryEngine.PermissionGuard 注入)           │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │  Row-Level Security (data_scope 格式见 10.4):                     │   │
│  │  用户A → data_scope.rules: [{field:"region", op:"in", values:["华东"]}]│
│  │    → PermissionGuard 在 ChartSQLBuilder 之前注入 WHERE 条件       │   │
│  │  用户B → rules 含 {field:"region", op:"*", ...} → 不附加条件      │   │
│  │  Cache Key 含 userDataScopeHash, 防止跨用户缓存泄露               │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                                                         │
│  第5层: 审计日志 (Phase 4 已实现)                                      │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │  bi_query_log：图表/SQL 查询（异步写入 QueryAuditService）          │   │
│  │  - 租户、用户、chartId、SQL、耗时、行数、row_limit、truncated、cache_hit、error │   │
│  │  - 批量查询单图失败亦落库；user_id 为登录用户 id                      │
│  │  bi_audit_log：操作审计（@Audited AOP + OperationAuditService）    │   │
│  │  - 登录/仪表盘 CRUD·发布·软删除(delete)/ACL/租户管理；IP/UA 捕获    │   │
│  │  - GET /audit/operations|queries（audit:view，租户内只读）          │   │
│  └─────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────┘
```

### 10.2 敏感配置加密与密钥管理

数据源密码使用 AES-256-GCM 加密存储。生产环境密钥通过环境变量注入，Phase 4+ 可对接 Vault/KMS 实现密钥轮换。

```java
@Component
public class SensitiveEncryptor {
    
    @Value("${easybi.crypto.secret-key}")
    private String secretKey;
    
    /** 写入数据库前加密数据源密码 */
    public String encrypt(String plainText) {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        SecretKeySpec keySpec = new SecretKeySpec(Base64.getDecoder().decode(secretKey), "AES");
        
        byte[] iv = new byte[12];
        SecureRandom.getInstanceStrong().nextBytes(iv);
        GCMParameterSpec gcmSpec = new GCMParameterSpec(128, iv);
        
        cipher.init(Cipher.ENCRYPT_MODE, keySpec, gcmSpec);
        byte[] encrypted = cipher.doFinal(plainText.getBytes(StandardCharsets.UTF_8));
        
        byte[] combined = new byte[iv.length + encrypted.length];
        System.arraycopy(iv, 0, combined, 0, iv.length);
        System.arraycopy(encrypted, 0, combined, iv.length, encrypted.length);
        
        return Base64.getEncoder().encodeToString(combined);
    }
}
```

### 10.3 高风险接口管控

| 接口 | MVP | 说明 |
|------|-----|------|
| `POST /api/v1/query/sql` | 关闭 | Phase 3 开放，仅 admin + 只读沙箱数据源 |
| 数据源连接 | 只读账号 | 连接配置强制 read-only 权限 |
| Excel 文件 | MinIO 存储 | 上传文件存 `{tenant_id}/uploads/`，不直接读本地路径 |

### 10.4 data_scope 行级权限 Schema

```json
{
  "rules": [
    { "field": "region", "op": "in", "values": ["华东", "华南"] },
    { "field": "dept_id", "op": "eq", "values": ["D001"] }
  ],
  "logic": "and"
}
```

| op | 说明 |
|----|------|
| `in` | 字段 IN 值列表 |
| `eq` | 字段等于单值 |
| `*` | 该字段不限制（可省略 rule） |

PermissionGuard 将 rules 转为 SQL WHERE 片段，字段名须在 `schema_snapshot` 白名单内。

### 10.5 权限判定优先级

```
1. admin 角色 → 跳过 data_scope（仍受资源 ACL deny 约束）
2. bi_resource_permission.deny → 直接拒绝访问
3. bi_resource_permission (view/edit/manage) → 覆盖角色默认 permissions
4. bi_role.permissions (功能权限) → dashboard:view / dataset:edit 等
5. data_scope (行级) → 注入 QueryEngine（admin 角色 skipRowLevel 除外，见 10.5）
6. 已发布 private 仪表盘 → 无 ACL 时须持全局 `dashboard:view` 或资源 allow；**查数另须 dataset/datasource view ACL**
```

冲突规则：**deny > allow**；无 ACL 记录时回退到角色 permissions。

**Service 层资源写操作（与读分离）：**

| 资源 | 读 | 编辑（save/update/preview 等） | 管理（publish/delete/ACL 等） |
|------|-----|-------------------------------|------------------------------|
| dashboard | `requireDashboardView` / 列表过滤 | `requireDashboardEdit` | `requireDashboardManage` |
| datasource | `requireDataSourceView` | `requireDataSourceEdit` | `requireDataSourceManage` |
| dataset | `requireDatasetView` | `requireDatasetEdit` | `requireDatasetManage` |

无资源 ACL 记录时，上表 edit/manage 列回退到全局 `*:manage` 角色权限；**已配置 ACL 时须满足对应级别的 allow**，不能单靠全局 `*:view` 越权。

**Controller 进门 vs Service 写权限（方案 A，双层）：**

REST Controller 上的 `@RequirePermission` / `@RequireAclManage` / `@RequireAclSubjectsList` 表示**全局 RBAC 或资源 manage 进门**；资源级 edit/manage 细粒度判定仍在 Service（`DashboardAccessPolicy`、`DatasetService`、`ResourceAccessService` 等）。

```
请求 → Controller（全局 *:view 或 *:manage 进门；manage 类写操作另需全局 *:manage）
     → Service（按资源 ID 查 ACL：edit / manage，或回退全局 *:manage）
     → 403 若未授权
```

典型映射（**Service 列仍为最终写权限依据**）：

| HTTP | Controller 注解 | Service 校验 |
|------|-----------------|--------------|
| `GET /dashboards/:id` | `dashboard:view` | `requireDashboardRead` |
| `PUT /dashboards/:id`（保存） | `dashboard:view` | `requireDashboardEdit` |
| `PATCH /dashboards/:id/layout` | `dashboard:view` | `requireDashboardEdit` |
| `POST /dashboards/:id/publish` | `dashboard:manage` | `requireDashboardManage` |
| `POST /dashboards/:id/publish-token/rotate` | `dashboard:manage` | `requireDashboardManage` |
| `POST /dashboards/:id/unpublish` | `dashboard:manage` | `requireDashboardManage` |
| `DELETE /dashboards/:id` | `dashboard:manage` | `requireDashboardManage` |
| `POST /dashboards/:id/restore` / `DELETE .../purge` | `dashboard:manage` | trash Service manage |
| `POST /dashboards/:id/versions/:v/rollback` | `dashboard:manage` | `requireDashboardManage` |
| `POST /dashboards`（新建） | `dashboard:manage` | 无既有资源 ACL，进门即须全局 manage |
| `PUT /datasets/:id` | `dataset:view` | `requireDatasetEdit` |
| `DELETE /datasets/:id` | `dataset:manage` | `requireDatasetManage` |
| `PUT /datasources/:id` | `datasource:view` | `requireDataSourceEdit` |
| `DELETE /datasources/:id` | `datasource:manage` | `requireDataSourceManage` |
| `POST /datasets`（新建） | `dataset:manage` | 另须目标数据源 `requireDataSourceEdit` |

**为何 edit 类写接口仍用 `*:view` 进门？**

支持「**仅资源 ACL 的协作者**」：用户全局只有 `dashboard:view`（或 `dataset:view`），但对某条资源被授予 `edit` ACL 时，仍应能保存该仪表盘/数据集。若在 Controller 层对 **save/patch/update** 要求全局 `*:manage`，会在进入 Service 前直接 403，破坏 Phase 3 资源授权模型。

**为何 manage 类写接口在 Controller 也要求 `*:manage`？**

publish / delete / rollback / restore 等**结构性变更**在进门即拦截无全局 manage 的用户，减少无效请求进入 Service；Service 仍二次校验资源 manage ACL（或全局 manage 回退）。

**安全性：** Controller 的 `*:view` 进门**不能**单独授予写权限。仅有全局 view、且无资源 edit/manage ACL 的用户，在 Service 层会回退要求 `*:manage` 并拒绝。审计写接口时应检查 Service 调用链，而非仅看 Controller 注解。

若未来要在 Controller 层也表达资源级 **edit** 权限，需新增解析路径参数并查 ACL 的注解（如 `@RequireResourceWrite`），与 Service 逻辑重复，当前未采用。

**Access Token 单活（`ActiveAccessTokenService`）：**

| 项 | 说明 |
|----|------|
| 用途 | 每用户仅一个有效 Access Token `jti`；登出 / 改密 / 禁用 / 重登后旧 Access 立即 401 |
| 有 Redis | Key `easybi:access-jti:{userId}`，TTL 与 Access 一致；**多实例共享** |
| 无 Redis | 进程内 Map + **expiresAt** TTL；**多实例不共享**（单节点 dev 可接受） |
| 强制 Redis | **不要求**；与 Query L2 的 prod Redis 校验独立 |

**ACL 管理 API 与 subjects 目录收窄（`AclDirectoryService`）：**

资源 ACL 的 `list` / `grant` / `revoke` 在 Controller 使用 `@RequireAclManage`，Aspect 解析 `resourceType` + `resourceId` 后调用 `requireResourceManage`（与 `ResourcePermissionService` 一致），**不再要求**全局 `dashboard:manage` 等即可管理「仅拥有资源 manage ACL」的资源。

`GET /api/v1/permissions/subjects` 供授权抽屉下拉选择主体，Controller 使用 **`@RequireAclSubjectsList`**（`RequireAclSubjectsListAspect` → `AclDirectoryService.requireListSubjectsAccess`）：

| 调用方式 | 门槛 | 返回 users | 返回 roles |
|----------|------|------------|------------|
| 无 `resourceId` | 任一全局 `*:manage` | 全部 active 用户 | 全部角色 |
| 带 `resourceType` + `resourceId` | 该资源 `requireResourceManage` | 见下表 | 见下表 |

带 `resourceId` 时的列表策略（在 manage 门槛通过后）：

| 调用方 | users | roles |
|--------|-------|-------|
| admin，或持有该资源类型全局 `*:manage` | 全部 active 用户 | 全部角色 |
| **仅**资源 manage ACL（无全局 manage） | 该资源 `bi_resource_permission` 上 **已有** `subject_type=user` 的主体 | 该资源 ACL 上 **已有** `subject_type=role` 的主体 **∪** 当前登录用户所属角色 |

设计取舍：

- **用户**含 PII，资源级 owner **不得**枚举全库用户；只能看到本资源上已出现过 user 主体（撤销/改级时仍有标签）。
- **角色**为组织元数据、敏感度低于用户；资源 owner 须能向**自己所在角色**授 ACL（常见「给本组角色开权限」），故在 ACL 已有角色之外并入 `caller.roleIds`。
- 若需向**从未出现在本资源 ACL 且非本人所属**的角色授权，须由 admin 或持有全局 `*:manage` 的操作者代授。

前端：`ResourceAclDrawer` 打开时请求 `GET /permissions/subjects?resourceType=&resourceId=`；`canOpen` 仅依赖 API 字段 `canResourceManage`（不再要求全局 `*:manage`）。

### 10.6 公开发布（公开链接）

公开链接通过 `publish_token` 分享 URL（`/public/dashboard/{publishToken}`），**layout 元数据与查数均需登录**；Spring Security 对 `/api/v1/public/**` 与业务 API 同样要求 JWT。

| 配置 / 行为 | 说明 |
|-------------|------|
| `publish_token` | 随机 UUID；`POST .../publish` 或 `.../publish-token/rotate` 生成/轮换 |
| `publish_token_expires_at` | 发布/轮换 body 可选 `expiresInDays`；过期返回 410 |
| `publish_url` | 相对路径 `/public/dashboard/{token}`，供前端复制 |
| 访问控制 | metadata / field-values / WebSocket 经 `requirePublishedMetadataAccess` → `DashboardAccessPolicy.requirePublishedView`（持有效 publishToken 的登录用户可访问该盘，仍受 **deny ACL** 约束）；`POST .../query` 同样调用 `requirePublishedView`；单图经 `ChartQueryExecutor` 走 publish-link 数据集/数据源 ACL（`requireDatasetViewViaPublishLink`） |
| 行级权限 | 与认证态一致：按登录用户 `data_scope` 注入 QueryEngine |
| Token 轮换 | 旧链接立即失效 |
| 取消发布 | `POST .../unpublish` 清空 token / url / 过期时间 |
| 回收站 | 软删除时同步取消发布 |
| 批量查询 | `POST /public/dashboards/:publishToken/query`；单图 `error` 不拖垮整批 |
| 筛选字段值 | `GET .../datasets/:datasetId/fields/:fieldName/values`；`DashboardFilterFieldPolicy` 校验 field 属于该盘 layout 引用的 dataset |
| WebSocket | 握手可带 `publishToken` 参数订阅公开 topic，同样需 JWT + ACL |
| 嵌入 iframe | `Content-Security-Policy: frame-ancestors` 白名单域名 |

前端：仪表盘列表「发布/轮换」弹窗仅配置**有效天数**；公开页未登录时展示登录引导。

---

## 十一、部署架构

### 11.1 本地 / 传统部署（当前默认）

> **说明**：仓库已移除 Docker Compose / Dockerfile；开发与演示均使用**本机 MySQL 8** + Flyway。详见 `docs/demo-runbook.md`。

**组件：**

| 组件 | 说明 |
|------|------|
| MySQL 8 | 元库 `easybi`（`application-dev.yml` / 生产 `DB_*`） |
| Redis | 可选，查询缓存（`REDIS_HOST`） |
| easybi-server | Spring Boot JAR，`SPRING_PROFILES_ACTIVE=prod` |
| easybi-frontend | 静态资源（Nginx 或 CDN 托管 `dist/`） |

**本地启动：**

```powershell
.\scripts\start-demo.ps1    # Flyway 初始化
.\scripts\start-dev.ps1     # 前后端
```

**生产**：构建 `easybi-server` JAR + `easybi-frontend/dist`，配置 `application-prod.yml` 与环境变量 `DB_*`、`JWT_SECRET` 等。

### 11.2 部署拓扑图 (MVP)

```
                    ┌──────────────┐
                    │   用户浏览器   │
                    └──────┬───────┘
                           │ HTTPS
                    ┌──────▼───────┐
                    │   Nginx      │  SSL + 静态资源 + /api 反代
                    │   :80/:443   │
                    └──┬──────┬────┘
                       │      │
            /api/* ────┘      └──── /* (前端 dist)
                       │
              ┌────────▼────────┐
              │  easybi-server  │  Spring Boot (MVP 单实例)
              │  :8080          │
              └──┬───┬────┬─────┘
                 │   │    │
        ┌────────▼┐ ┌▼──────┐
        │  MySQL 8 │ │ Redis │
        │ 元数据库  │ │ L2缓存 │
        └─────────┘ └───────┘
        (MinIO 可选 — Phase 2+ 导出/文件上传, --profile storage)
                 │
        ┌────────▼─────────┐
        │  外部数据源       │
        │  MySQL/PG/Hive... │
        └──────────────────┘
```

### 11.3 水平扩展 (Phase 4+, K8s)

```
Nginx Ingress
    └── easybi-server Deployment (replicas: N, 无状态)
            ├── MySQL 8 (主从 / 云 RDS)
            ├── Redis Cluster
            ├── MinIO / OSS
            └── 可选: Spring Cloud Gateway (独立网关层)
```

> 多平台本地开发与各环境部署详见 [十八、多平台开发与部署](#十八多平台开发与部署)。

---

## 十二、技术选型总结

| 维度 | 选择 | 核心理由 |
|------|------|----------|
| **后端框架** | Spring Boot 3.x + JDK 17 | Java生态成熟，HikariCP连接池稳定 |
| **ORM** | MyBatis-Plus | JSON支持好，动态SQL灵活 |
| **前端框架** | React 18 + TypeScript + Vite 5 | 生态最大，拖拽布局成熟 |
| **UI组件库** | Ant Design 5.x | 企业级中后台最佳选择 |
| **图表库** | ECharts 5.x + echarts-wordcloud | 趋势/对比/占比类图表 |
| **透视表** | @antv/s2 | 行列交叉聚合 |
| **拖拽布局** | react-grid-layout | 12列栅格，响应式 |
| **拖拽交互** | @dnd-kit/core | 字段映射拖拽 |
| **状态管理** | Zustand + TanStack Query | L1 浏览器缓存 (staleTime 30s) |
| **元数据库** | MySQL 8 | JSON 列存储 ChartConfig；utf8mb4 |
| **缓存** | Redis 7 + Caffeine | L2 Redis + L3 本地元数据缓存 |
| **文件存储** | MinIO (Phase 2+, 可选) | 导出文件 + Excel 上传；MVP 不依赖 |
| **认证** | Spring Security + JWT | 多角色 RBAC + 资源 ACL + 行级权限 |
| **加密** | AES-256-GCM | 数据源密码加密，Phase 4+ 对接 Vault/KMS |
| **部署** | JAR + 静态前端 + 外置 MySQL/Redis；Phase 4+ 可选 K8s | 本地 dev 用本机 MySQL，无容器编排 |
| **多平台** | Win / Linux / macOS + amd64 / arm64 | 见第十八章 |
| **可观测性** | OpenTelemetry + Prometheus (Phase 4+) | 链路追踪 + 慢查询告警 |

---

## 十三、实施路线图

> v1.1 调整：收敛 MVP 范围，避免 Phase 1 过度承诺；总周期约 17 周。

```
Phase 1 (可演示 MVP - 5周)
├── 项目脚手架 (Spring Boot + React + Vite，Win/Linux/macOS 通用)
├── 跨平台 dev 脚本 (Makefile + dev.sh + dev.ps1 + init-db.ps1)
├── 数据源管理 (MySQL/PostgreSQL 连接、测试、元数据浏览)
├── 数据集管理 (sql_query + table 两种类型，暂不做 join_model)
├── 5 种图表 (柱/折/饼/明细表/KPI) + ChartPlugin 注册表
├── 固定布局仪表盘 (保存/查看，暂不做拖拽)
├── QueryEngine 核心管道 (PermissionGuard 占位 + ChartSQLBuilder)
├── 基础 RBAC (登录 + 多角色，无行级权限)
├── Redis 固定 TTL 缓存 (L2)
└── 同步 Excel 导出 ✅；MinIO 与异步 export/tasks 可选（Phase 3 ✅）

Phase 2 (设计器 - 4周)
├── react-grid-layout 拖拽 + @dnd-kit 字段映射
├── 维度/度量配置面板 + debounce 实时预览
├── 全局/局部筛选器
├── 扩展 8 种图表 + @antv/s2 透视表
├── 组件联动 (Cross-Filtering)
├── 样式/主题配置面板
└── 导出 Excel/PNG

Phase 3 (企业级 - 4周)
├── 行级数据权限 (PermissionGuard + data_scope Schema)
├── join_model / union 数据集
├── 计算字段 + FormulaParser (白名单 AST)
├── 多角色 RBAC + bi_resource_permission + 权限优先级
├── 仪表盘 version 乐观锁 + 版本历史
├── publish_token 公开发布 + 嵌入安全
├── 导出 PDF + 异步大报表 (POST /export/tasks)
├── 审计日志 + 慢查询监控
└── 自定义 SQL 接口 (admin + 只读沙箱)

Phase 4 (高级特性 - 按需)
├── ClickHouse / Hive 适配器
├── WebSocket 实时推送 (/ws, STOMP, JWT + publishToken) ✅
├── 同环比 quick_calc (ResultTransformer 二次计算)
├── 多租户 tenant_id 隔离 + bi_tenant + 租户 bootstrap（未实现，见 §1.3）
├── 操作/查询审计 bi_audit_log + bi_query_log + /audit/* ✅
├── CDC 缓存失效 (可选插件)
├── K8s 部署 + OpenTelemetry 链路追踪
├── 数据血缘分析
└── 移动端适配
```

---

## 十四、核心设计亮点总结

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    EasyBI 系统设计全景图                                  │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│   🎨 前端 (React + ECharts + @antv/s2 + react-grid-layout)             │
│   ├── ChartPlugin 注册表：新增图表 = 新增一个 plugin 文件               │
│   ├── layout_config SSOT：布局/联动/筛选 Widget 统一持久化             │
│   ├── EChartsBridge 委托 plugin.buildOption，配置与渲染解耦            │
│   ├── 设计器：debounce 500ms + AbortController 实时预览                │
│   └── 组件联动：linkageOutput 有向图 + 环检测 + 单次点击 1-hop
│                                                                         │
│   🌐 接入层 (MVP: Nginx + Spring Security)                            │
│   ├── RESTful /api/v1/ + 统一响应体 R<T>                               │
│   ├── 仪表盘乐观锁 (version + 409 Conflict)                            │
│   └── Phase 4+ 可演进独立 Gateway                                      │
│                                                                         │
│   ⚙️ 核心引擎 (easybi-query + easybi-metadata)                          │
│   ├── PermissionGuard → SemanticResolver → ChartSQLBuilder             │
│   ├── SQLDialectResolver + AdapterFactory                              │
│   ├── ConnectionPoolManager: 每数据源独立 HikariCP 只读池               │
│   ├── QueryConcurrencyLimiter: 批量查询限流                           │
│   └── 三级缓存: TanStack Query → Redis → Caffeine                      │
│                                                                         │
│   💾 数据层                                                              │
│   ├── MySQL 8: 元数据 + ChartConfig (dimensions/measures 统一 schema)   │
│   ├── Redis + Caffeine: L2/L3 查询与元数据缓存                          │
│   └── MinIO (Phase 2+): 导出 + Excel 上传，MVP 可选              │
│                                                                         │
│   🛡️ 安全体系                                                            │
│   ├── 多角色 RBAC + bi_resource_permission 资源 ACL                    │
│   ├── PermissionGuard 行级权限注入 + Cache Key 含 dataScopeHash         │
│   └── SQL 白名单 + AST + 超时 + LIMIT                                  │
│                                                                         │
│   🚀 部署                                                                 │
│   └── MVP: JAR + Nginx 静态资源 + MySQL；Phase 4: K8s 无状态扩展          │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

**六大核心设计亮点：**

| # | 设计亮点 | 说明 |
|---|----------|------|
| 1 | **配置即查询** | 拖拽维度/度量，SemanticResolver + ChartSQLBuilder 自动生成 SQL |
| 2 | **适配器模式** | 新增数据源实现 `DataSourceAdapter` 并注册到 `AdapterFactory` |
| 3 | **ChartPlugin 注册表** | 新增图表注册 plugin，validate + buildOption 一体化 |
| 4 | **统一 ChartConfig** | ER/DDL/TS/Java 四套模型对齐 dimensions/measures/series |
| 5 | **组件联动** | 有向图管理拓扑，DFS 环检测，Cross-Filtering |
| 6 | **三级缓存** | L1 浏览器 → L2 Redis → L3 Caffeine，Key 含 dataScope（V1 无 tenant 维度） |
| 7 | **layout_config SSOT** | 布局/联动/筛选 Widget 统一存储，消除双轨 |

---

## 十五、架构优化修订说明 (v1.0 → v1.1)

### 15.1 修订摘要

| 类别 | v1.0 问题 | v1.1 优化 |
|------|-----------|-----------|
| **术语** | ODS/DWD/DWS/ADS 与数仓混淆 | 改为 Presentation / Semantic / Connectivity 三层 |
| **DDL** | bi_chart 先于 bi_dashboard 创建 | 修正建表顺序，补充 relation/ACL 表（V1 无 bi_category） |
| **模型** | x_axis/y_axis 与 dimensions/measures 不一致 | 全文档统一 ChartConfig schema |
| **权限** | 单 role_id，无资源 ACL | bi_user_role 多角色 + bi_resource_permission |
| **查询** | 缺少权限注入与 join_model 解析 | PermissionGuard + SemanticResolver 管道 |
| **缓存** | CDC 在 MVP 承诺 | MVP 仅固定 TTL + 手动刷新，CDC 移至 Phase 4 |
| **网关** | 独立 Gateway 与部署不符 | MVP 标注 Nginx + Spring Security，Gateway 为演进路径 |
| **部署** | compose replicas 无效 | MVP 单实例，K8s 水平扩展独立章节 |
| **前端** | 20+ 独立 Chart 组件 + heatmap 透视表 | ChartPlugin 架构 + @antv/s2 |
| **路线** | 14 周覆盖过多 | 收敛 MVP，总周期约 17 周 |

### 15.2 优化优先级

```
P0 (已纳入 v1.1)          P1 (Phase 2-3)           P2 (Phase 4+)
─────────────────          ──────────────           ─────────────
DDL 顺序修复               join_model 数据集         多租户 tenant_id
ChartConfig 统一           行级权限完整实现          独立 API Gateway
PermissionGuard 设计       @antv/s2 透视表           CDC 缓存失效
部署与 dev 文档对齐      乐观锁 + 版本历史         数据血缘
三级缓存 Key 设计          异步导出 MQ               OpenTelemetry
```

### 15.3 横切能力补充清单

以下能力在 v1.1 中补充设计，按 Phase 实施：

| 能力 | Phase | 说明 |
|------|-------|------|
| 多租户 `tenant_id` | 4 | 元数据表统一字段，Cache Key 隔离 |
| 仪表盘版本管理 | 3 | `bi_dashboard.version` + `bi_dashboard_version` |
| Schema 变更感知 | 2 | `schema_stale` 标记 + 按 source_id 删缓存 |
| 异步导出 | 3 | Redis Stream + 进度查询 API |
| 可观测性 | 4 | OpenTelemetry 追踪 QueryEngine 各阶段耗时 |
| WebSocket 推送 | 4 | `/ws/dashboard/{id}` 定时刷新推送 |

---

## 十六、v1.2 补充设计

> 基于 v1.1 二次架构审阅，补齐布局 SSOT、连接池、并发限流等待闭环项。

### 16.1 v1.1 → v1.2 修订摘要

| 类别 | v1.1 遗留问题 | v1.2 优化 |
|------|---------------|-----------|
| **布局** | layout_config 与 bi_chart.position 双轨 | layout_config 为唯一 SSOT，移除 position |
| **筛选器** | bi_global_filter 与 layout 重复 | 全局筛选器并入 layout widget (type=filter) |
| **连接池** | 1.3 承诺但未落地 | ConnectionPoolManager + pool_config |
| **数据源** | P0 与 Phase 1 不一致 | 2.3 增加交付阶段列 |
| **图表** | 20+ 图表与 MVP 混淆 | 4.1 增加 Phase 交付矩阵 |
| **并发** | 批量查询无限流 | QueryConcurrencyLimiter (6.5) |
| **FormulaParser** | 无语法规范 | 白名单 AST 规范 (6.6) |
| **缓存** | 权限变更不失效 | 6.7 补充失效策略 |
| **导出** | 仅同步 API | 异步 export/tasks (Phase 3) |
| **发布** | publish_url 无安全设计 | publish_token + 登录后公开链接访问 (§10.6) |
| **union** | 无表结构 | query_config.queries[] 结构 |
| **chart_type** | 与 config.chartType 可能冲突 | chart_type 权威 + 保存校验 |
| **tenant_id** | V1 未实现 | 见 §1.3 Phase 4+ 规划 |
| **软删除** | 无 | deleted_at (数据源/仪表盘) |

### 16.2 Phase 1 开工就绪度

| 检查项 | v1.1 | v1.2 |
|--------|------|------|
| 布局存储策略 | ⚠️ | ✅ layout_config SSOT |
| 连接池管理 | ❌ | ✅ ConnectionPoolManager |
| ChartConfig 契约 | ✅ | ✅ |
| DDL 可执行 | ✅ | ✅ (移除 global_filter) |
| **综合就绪度** | ~78% | **~92%** |

> v1.3 进一步修复文档自洽性，就绪度见 [十七、v1.3 一致性修复](#十七v13-一致性修复)（~93%）。

---

## 十七、v1.3 一致性修复

> 基于 v1.2 第三次架构审计，消除文档内部矛盾，补齐 API 契约与 MVP 核心伪代码。

### 17.1 v1.2 → v1.3 修订摘要

| 类别 | v1.2 问题 | v1.3 修复 |
|------|-----------|-----------|
| **5.2 TS 类型** | `i` / `globalFilters` 与 5.3 JSON 不一致 | 统一为 `id` / `refId`，移除 globalFilters |
| **ChartConfig** | linkage 与 layout 双存 | 删除 linkage，联动仅存 layout |
| **data_scope** | 10.1 简写 vs 10.4 结构化 | 10.1 改为 rules 格式 |
| **公开访问** | URL + Header 双 token、语义冲突 | 仅 URL path；layout/查数均需 JWT + ACL (§10.6) |
| **ACL deny** | 承诺 deny 但无字段 | permission 增加 `deny` 类型 |
| **GET dashboard** | 响应结构未定义 | 8.3 补充 layoutConfig + charts 契约 |
| **保存流程** | 无事务与 ID 约定 | 5.3 单事务 + widget.id/refId 表 |
| **SemanticResolver** | MVP 无伪代码 | 6.8 sql/table 实现 |
| **并发限流** | QueryEngine 未接入 | 6.9 `QueryConcurrencyLimiter` + `ChartQueryExecutor` |
| **异步导出** | 无持久化表 | bi_export_task DDL |

### 17.2 Phase 1 开工就绪度

| 检查项 | v1.2 | v1.3 |
|--------|------|------|
| 前后端 layout 类型一致 | ⚠️ | ✅ |
| API 响应契约 | ❌ | ✅ |
| SemanticResolver MVP | ⚠️ | ✅ |
| 文档自洽 | ⚠️ | ✅ |
| **综合就绪度** | ~88% | **~93%** |

> v1.4/v1.5 进一步修复见 [十九、v1.5 审计优化补充](#十九v15-审计优化补充)（综合 ~96%）。

---

## 十八、多平台开发与部署

> 原则：**应用与中间件均本地/传统部署**（本机 MySQL 8 + 可选 Redis）；同一套脚本在 Windows / Linux / macOS 上行为一致。

### 18.1 支持矩阵

| 维度 | 支持范围 | 说明 |
|------|----------|------|
| **开发 OS** | Windows 10/11、Linux (Ubuntu/CentOS)、macOS (Intel/Apple Silicon) | JDK/Node 本地安装，MySQL 8 本机或远程 |
| **生产 OS** | Linux（推荐 Ubuntu 22.04 LTS） | JAR + Nginx/CDN + 外置 MySQL/Redis |
| **CPU 架构** | `linux/amd64`、`linux/arm64` | 后端 JAR 跨平台；前端静态资源无架构限制 |
| **部署形态** | 本地 dev、传统 VM、K8s、云 RDS/OSS | 配置通过环境变量切换 |
| **CI** | GitHub Actions `ci.yml`：**8 jobs**（build、flyway×4、prod-smoke、testcontainers、ws-relay） | backend verify + frontend test/build + 四方言 Flyway |

### 18.2 本地开发（跨平台）

**前置依赖：**

| 工具 | 版本 | Windows | Linux/macOS |
|------|------|---------|-------------|
| JDK | 17+ | Temurin / Oracle | temurin-17 |
| Node.js | 20 LTS | nvm-windows / 官方安装包 | nvm / fnm |
| Maven | 3.9+ | 随项目 wrapper 或独立安装 | `./mvnw` |

**统一启动：**

```bash
make dev          # 打印本地 MySQL + 应用启动步骤
make init-db      # Flyway 迁移

./scripts/dev.sh dev
.\scripts\dev.ps1 help
```

**应用进程（各 OS 相同）：**

```bash
# 终端 1 - 后端 (仓库根目录)
./mvnw -pl easybi-server spring-boot:run -Dspring-boot.run.profiles=dev

# 终端 2 - 前端
cd easybi-frontend && npm install && npm run dev
```

Windows 下将 `./mvnw` 换为 `mvnw.cmd`。路径分隔符由 Spring/Node 自动处理，**禁止在代码中硬编码 `\` 或 `C:\`**。

### 18.3 环境配置策略

```
.env.example          → 模板提交到 Git
.env                  → 本地复制，不入 Git
application-dev.yml   → 连接本机 MySQL（localhost:3306）
application-prod.yml  → 生产 DB_* 环境变量
```

| 变量 | dev 默认 | prod |
|------|----------|------|
| `DB_HOST` | localhost | 生产 MySQL 主机 |
| `DB_PORT` | 3306 | 3306 |
| `DB_USER` | 见 application-dev.yml | `${DB_USER}` |
| `DB_PASSWORD` | 见 application-dev.yml | `${DB_PASSWORD}` |
| `REDIS_HOST` | localhost | `${REDIS_HOST}` |
| `MINIO_ENDPOINT` | *(可选)* | *(可选)* |

### 18.4 部署模式

```
┌─────────────────────────────────────────────────────────────────┐
│  Mode A: 本地开发 (任意 OS)                                       │
│  本机 MySQL 8 + Redis（可选）│  Spring Boot + Vite HMR          │
│  初始化: scripts/init-db.ps1 / start-demo.ps1                   │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  Mode B: 传统部署 (演示 / 中小生产)                               │
│  JAR + 静态 dist + 外置 MySQL/Redis（Nginx 反代）                 │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  Mode C: Kubernetes (Phase 4+, 企业生产)                          │
│  Helm Chart / Kustomize，支持云厂商托管 MySQL/Redis/OSS              │
└─────────────────────────────────────────────────────────────────┘
```

### 18.5 生产构建

```bash
# 后端
./mvnw -pl easybi-server -am package -DskipTests

# 前端
cd easybi-frontend && npm ci && npm run build
# 产物: easybi-frontend/dist → 由 Nginx 或 CDN 托管
```

### 18.6 Windows 特别说明

| 场景 | 建议 |
|------|------|
| MySQL | 本机安装 MySQL 8，账号与 `application-dev.yml` 一致 |
| 脚本 | 优先 `.\scripts\dev.ps1` / `.\scripts\start-dev.ps1` |
| 行尾 | `.gitattributes` 强制 `*.sh text eol=lf`，避免 shell 脚本失败 |
| 路径长度 | 启用 Windows 长路径，或克隆到浅层目录 |

### 18.7 CI/CD 多平台流水线

当前 `.github/workflows/ci.yml` 含 **8 个 job**：

| Job | 作用 |
|-----|------|
| `build` | `./mvnw -pl easybi-server -am verify` + 前端 lint/vitest/build |
| `flyway-mysql` / `postgresql` / `sqlserver` / `oracle` | 四方言 V1 迁移校验 |
| `prod-smoke` | prod 密钥/Redis 单测 + 栈启动 smoke |
| `testcontainers` | `EASYBI_TESTCONTAINERS=true` 外部 MySQL + AdapterFactory 冒烟 |
| `ws-relay`（软失败） | `EASYBI_WS_RELAY_INTEGRATION=true` STOMP 61613 可达性；需 RabbitMQ STOMP 插件 |

### 18.8 云平台适配（Phase 4+ 可选）

| 平台 | 元数据库 | 缓存 | 文件 | 部署 |
|------|----------|------|------|------|
| 自建 | MySQL 8 | Redis | MinIO | Compose / K8s |
| 阿里云 | RDS MySQL | Redis 云版 | OSS | ACK (K8s) |
| AWS | RDS | ElastiCache | S3 | EKS |
| Azure | Azure Database | Azure Cache | Blob | AKS |

通过 `application-{profile}.yml` + 环境变量切换，**应用代码无云平台硬编码**。

---

## 十九、v1.5 审计优化补充

> 基于 v1.4 第四次架构审计，统一 Monorepo 结构、补齐 Phase 1 脚手架、消除文档/仓库漂移。

### 19.1 v1.4 → v1.5 修订摘要

> **v1.9 说明**：下表中 `docker/`、compose 相关项已在 v1.9 随 Docker 部署方案移除；现采用本机 MySQL + Flyway，见 §11.1 与根目录 `README.md`。

| 类别 | v1.4 问题 | v1.5 修复 |
|------|-----------|-----------|
| **工程结构** | 文档 `easybi/` 子目录 vs Dockerfile 根目录 | 统一 Monorepo 根 = `EasyBI/`（Dockerfile **v1.9 已移除**） |
| **数据库迁移** | Flyway 与 PG initdb 双轨 | Flyway SSOT，`sql/` 仅 README 说明 |
| **9.1 数据流** | `{ dashboard, widgets[] }` | 对齐 8.3 `{ layoutConfig, charts[] }` |
| **PUT dashboard** | 无请求体 | 8.3 补充全量保存 JSON 契约 |
| **导出 API** | 无 Phase 标注 | 同步 Excel ✅；异步 `export/tasks` ✅（§8.3）；PDF/CSV 仍为 Phase 2/3 |
| **11.1 compose** | 内嵌 YAML 与仓库漂移 | 引用 `docker/docker-compose.yml`（**v1.9 已移除**，改本机 MySQL + Flyway） |
| **MinIO 连接** | storage profile 未自动注入 | 新增 `docker-compose.storage.yml` overlay（**v1.9 已移除**，MinIO 改环境变量可选配置） |
| **compose 环境** | 缺 `DB_USER` | 补充 `DB_USER=easybi`（**v1.9 已移除**，dev 用 `application-dev.yml`） |
| **脚手架** | 无代码 / 无 ci-build.sh | Maven 三模块 + Vite 前端 + Flyway V1 |
| **PermissionGuard** | Phase 1 语义不清 | 6.1 标注空实现；core 已落地 stub |

### 19.2 Phase 1 开工就绪度

| 检查项 | v1.4 | v1.5 |
|--------|------|------|
| Monorepo 目录与 Dockerfile 一致 | ❌ | ✅（Dockerfile **v1.9 已移除**，目录结构仍有效） |
| Flyway V1 迁移脚本 | ❌ | ✅ |
| 后端可启动 (health API) | ❌ | ✅ |
| 前端可构建 | ❌ | ✅ |
| dev 脚本路径正确 | ⚠️ | ✅ |
| 文档 9.1 / PUT / export Phase | ⚠️ | ✅（v2.3 已与实现对齐） |
| **综合就绪度** | ~91% | **~99%** |

### 19.3 本地验证命令

```bash
# 1. 数据库
make init-db

# 2. 后端 (Flyway 自动建表)
./mvnw -pl easybi-server spring-boot:run -Dspring-boot.run.profiles=dev
curl http://localhost:8080/api/v1/health

# 3. 前端
cd easybi-frontend && npm install && npm run dev

# 4. 全量 CI 构建
./scripts/ci-build.sh
```

### 19.4 实施文档

| 文档 | 说明 |
|------|------|
| [development-standards.md](./development-standards.md) | 编码规范 v1.3、ChartPlugin、Phase 1 禁止项 |
| [development-plan.md](./development-plan.md) | Phase 1 六周计划 v1.3、Gate 里程碑、Backlog P1-001～030 |
| [demo-runbook.md](./demo-runbook.md) | 演示彩排与日常编辑路由 |

---

## 二十、v1.6 元数据库 MySQL 变更

> v1.5 元数据库为 PostgreSQL 15；v1.6 与仓库实现对齐，**默认元数据库改为 MySQL 8**。

### 20.1 变更摘要

| 类别 | v1.5 | v1.6 |
|------|------|------|
| **元数据库** | PostgreSQL 15 | **MySQL 8**（utf8mb4） |
| **JSON 列类型** | JSONB | **JSON** |
| **布尔列** | BOOLEAN | **TINYINT(1)** |
| **Docker 服务名** | easybi-pg :5432 | **localhost:3306**（本机 MySQL，无 compose 服务名） |
| **环境变量** | `PG_PASSWORD` | **`application-dev.yml`** / 生产 `DB_*` |
| **Flyway V1** | PG 方言 DDL | **MySQL 方言 DDL**（`V1__baseline_schema.sql`，含原 V1～V21 合并） |
| **外部数据源** | MySQL + PostgreSQL | **不变**（Phase 1 P0） |

### 20.2 边界说明

```
spring.datasource  →  MySQL 8     ← EasyBI 元数据（用户/配置/仪表盘）
DataSourceAdapter  →  MySQL / PG  ← 用户注册的业务库（Week 2 起）
```

- `easybi-server/pom.xml` 仍保留 `postgresql` JDBC：**仅用于连接外部 PostgreSQL 数据源**，非元库驱动。
- 后端单元测试使用 Mockito / `@WebMvcTest`；联调验收见 `scripts/acceptance-integration.ps1`（需本地已启动前后端）。

### 20.3 本地验证

```bash
make dev        # 打印步骤
./scripts/init-db.ps1   # Windows: .\scripts\init-db.ps1
./mvnw -pl easybi-server spring-boot:run -Dspring-boot.run.profiles=dev
curl http://localhost:8080/api/v1/health
```

`.env` 参考 `.env.example`（端口/CORS/JWT）；MySQL 账号见 `application-dev.yml`。

---

## 二十一、v1.7 服务分层与 core 去 Spring 化

> 与仓库 2026-06 重构对齐：去掉 `QueryFacadeService` / `DashboardService` 门面；query/metadata 去 Spring 注解；layout/security 迁入 server.validation；前端设计器 store/grid 分片。

### 21.1 变更摘要

| 类别 | v1.6 | v1.7 |
|------|------|------|
| **查询入口** | 单类 `QueryFacadeService` | `service/query/`：`ChartQueryService`、`DashboardQueryService`、`PublishedDashboardQueryService` 等 |
| **仪表盘入口** | 单类 `DashboardService` | `service/dashboard/`：`Crud` / `Publish` / `Trash` / `Version` + `DashboardSupport` |
| **Controller 依赖** | 注入 Facade | **直接注入子 Service**（如 `QueryController` → `ChartQueryService` + `DashboardQueryService`） |
| **core 模块** | `@Component` + `CacheService` 依赖 Redis | 纯 Java；`QueryCache` 接口；`CoreBeansConfiguration` + `RedisQueryCache` |
| **前端设计器状态** | 单文件 `useDashboardStore.ts` | `stores/dashboard/*` 分片 + 薄组合层 |
| **DashboardGrid** | 单文件 ~500 行 | `grid/gridWidgetContext`、`widgets/*` + 壳层 |
| **大页面** | 单文件页面组件 | `DatasetPage` / `OperationAuditPage` 拆 hook + 子组件 |

### 21.2 后端调用链（查询）

```
QueryController
  ├─ POST /query/chart      → ChartQueryService → ChartQueryExecutor → QueryEngine
  ├─ POST /query/preview    → ChartQueryService
  └─ POST /query/dashboard  → DashboardQueryService → executeBatch → ChartQueryExecutor

PublicDashboardController
  ├─ GET .../{publishToken}  → PublishedDashboardAccess.requireByPublishToken
  │                          → PublishedDashboardQueryService.requirePublishedMetadataAccess
  │                          → DashboardCrudService.getPublicDetail(dashboard)
  └─ GET .../datasets/:datasetId/fields/:fieldName/values
                             → 同上鉴权 → DatasetService.listFieldValuesForPublishedDashboard
                                （DashboardFilterFieldPolicy 白名单）

PublicQueryController
  └─ POST .../query          → PublishedDashboardAccess.requireByPublishToken
                             → PublishedDashboardQueryService.queryPublishedDashboard
                             → DashboardQueryService.queryDashboardWithLayout → ChartQueryExecutor
```

### 21.3 后端调用链（仪表盘）

```
DashboardController
  ├─ CRUD / patchLayout     → DashboardCrudService (+ DashboardSupport)
  ├─ publish / unpublish    → DashboardPublishService
  ├─ trash / restore / purge  → DashboardTrashService
  └─ versions / rollback      → DashboardVersionService
```

### 21.4 元库 Flyway 与 prod

- 元库方言目录：`db/migration/mysql|postgresql|oracle|sqlserver/`（`MetadataDatabaseConfig` 按 JDBC URL 选择）
- prod 强依赖 Redis（`ProdRedisStartupValidator`）；dev 无 Redis 时使用 `NoOpQueryCache`
- Flyway V2 仅写入租户与角色，不插入用户；dev 演示账号由 `DevSeedUserBootstrap` 启动时补回；prod 须自行创建管理员

### 21.5 文档与代码一致性

| 检查项 | v1.6 | v1.7 |
|--------|------|------|
| 查询/仪表盘 Service 分层 | ⚠️ 文档仍写 Facade | ✅ 与代码一致 |
| core Spring 耦合说明 | ⚠️ | ✅ QueryCache + CoreBeansConfiguration |
| 前端 store 结构 | ⚠️ | ✅ dashboard 分片 |
| **综合就绪度** | ~96% | **~97%**（实施细节以仓库为准） |

### 21.6 前端大页面拆分（2026-06）

| 页面 | 拆分后结构 |
|------|------------|
| **DatasetPage** | `useDatasetPageActions`（Query/Mutation）、`DatasetListTable`、`DatasetFormModal`、`datasetFormUtils` |
| **DashboardGridWidget** | `gridWidgetContext.ts`、`widgets/staticGridWidgets.tsx`（文本/图片/筛选等）、`widgets/chartGridWidget.tsx` |
| **OperationAuditPage** | `operationAudit/constants`、`OperationAuditFilters`、`QueryAuditFilters`、`auditColumns` |

原则：页面组件只做布局编排；表格列、表单区块、TanStack Query 逻辑下沉到同目录子模块。

---

## 二十二、v1.7 演进：Maven 子模块与 WebSocket 多实例

> **状态**：`easybi-metadata` 与 `easybi-query` **已拆分**；`layout/security` **已迁入 server.validation**（§22.1）。WebSocket 多实例 STOMP relay 仍为规划项（§22.2）。

### 22.1 Maven 子模块拆分

**现状（v1.7，metadata + query 已拆分；layout/security 已迁入 server ✅）**

```
EasyBI/
├── easybi-common/     # 枚举、异常、R<T>、ChartTypes
├── easybi-metadata/   # AdapterFactory、*Adapter、ConnectionPoolManager
├── easybi-query/      # QueryEngine、ChartSQLBuilder、QueryCache 契约
├── easybi-server/     # Controller、Service、validation、Mapper、RedisQueryCache、Flyway
└── easybi-frontend/   # React（非 Maven 模块）
```

**依赖方向（已实施）**

```
easybi-server → easybi-query → easybi-metadata → easybi-common
```

**拆分进度**

| 模块 | 状态 | 迁出来源 | 职责 |
|------|------|----------|------|
| `easybi-metadata` | ✅ 已拆分 | 原 `easybi-core/adapter` | 外部数据源连接与 Schema introspection |
| `easybi-query` | ✅ 已拆分 | 原 `easybi-core/query` + `cache` | 图表 SQL 生成与执行；QueryCache 接口 |
| `easybi-server` | ✅ | 原 `easybi-core/layout` + `security` | REST、RBAC、Flyway、`server.validation.*` |

**迁移原则（仍适用）**

1. **接口先行**：`QueryCache`、`DataSourceAdapter` 等为纯 Java 接口；server 提供 Redis/审计实现。  
2. **依赖方向**：`server → query → metadata → common`，禁止反向依赖。  
3. **包名**：query 为 `com.easybi.query.*`；metadata 为 `com.easybi.metadata.adapter.*`；layout/security 为 `com.easybi.server.validation.*`。  
4. **CI 不变**：`mvn -pl easybi-server -am test` 保持绿。

**根 POM（已实施）**

```xml
<modules>
  <module>easybi-common</module>
  <module>easybi-metadata</module>
  <module>easybi-query</module>
  <module>easybi-server</module>
</modules>
```

**已完成**

- `layout/`、`security/` 迁入 `easybi-server/src/.../validation/`，删除 `easybi-core` 模块。  
- 单测随模块迁移：`easybi-query/src/test/.../query/*`、`easybi-server/src/test/.../validation/*`。

### 22.2 WebSocket 多实例 STOMP Relay（规划）

**现状（单实例 Simple Broker）**

```java
// WebSocketConfig — 进程内 /topic 广播
registry.enableSimpleBroker("/topic");
registry.setApplicationDestinationPrefixes("/app");
// 端点：/ws（SockJS），握手 JwtWebSocketHandshakeInterceptor
```

- 前端：`useDashboardWebSocket` → SockJS + STOMP，订阅 `/topic/dashboard/{id}` 或 `/topic/public/{publishToken}`。  
- 后端：`DashboardEventPublisher` 在 save/publish/rollback 后向当前 JVM 内所有订阅者广播。  
- **限制**：水平扩展多副本时，各实例 Simple Broker **不共享**，用户在实例 A 上的订阅收不到实例 B 触发的推送。

**目标（多实例）**

```
┌─────────┐     ┌─────────┐
│ server-1│     │ server-2│
└────┬────┘     └────┬────┘
     │  STOMP relay   │
     └───────┬────────┘
             ▼
      Redis Pub/Sub  或  RabbitMQ STOMP
             ▲
     /topic/dashboard/{dashboardId}
     /topic/public/{publishToken}
```

**推荐演进步骤**

| 阶段 | 改动 | 说明 |
|------|------|------|
| 1 | `spring.redis` 已用于 QueryCache | 复用同一 Redis 集群做运维 familiarity |
| 2 | 引入 `spring-boot-starter-reactor-netty` + `RelayRegistration` 或 **RabbitMQ STOMP** | 替换 `enableSimpleBroker` 为 `enableStompBrokerRelay("/topic")` |
| 3 | 配置 `relay.host` / `relay.port` / 虚拟主机；Nginx `sticky` 可选（SockJS 降级路径） | 与 `WebProperties.corsAllowedOrigins` 对齐 |
| 4 | `DashboardEventPublisher` 不变 | 仍 `SimpMessagingTemplate.convertAndSend`，由 relay  fan-out |
| 5 | 握手鉴权 | `JwtWebSocketHandshakeInterceptor` 保持；relay 层不解析 JWT |

**配置草案（未入库，实施时新建 `application-prod.yml` 段）**

```yaml
# 示例：RabbitMQ STOMP relay（二选一）
spring:
  rabbitmq:
    host: ${RABBITMQ_HOST:localhost}
    port: 5672
# WebSocketConfig 改为：
# registry.enableStompBrokerRelay("/topic")
#     .setRelayHost(...).setRelayPort(61613);
```

**降级策略**：单节点 dev 继续使用 `enableSimpleBroker`；通过 `easybi.websocket.relay.enabled` 切换 relay / simple。运维步骤见 [websocket-relay-runbook.md](./websocket-relay-runbook.md)。

### 22.3 与路线图对齐

| 项 | 批次 | 文档章节 |
|----|------|----------|
| Oracle/SQL Server Adapter | P4 已落地代码 | §8.2、`AdapterFactory` |
| Maven metadata/query 拆分 | P4 ✅ 已落地 | §22.1 |
| WS 多实例 STOMP relay | P4 规划 | §22.2 |
| 前端大页面拆分 | 第三批 ✅ | §21.6 |

---

## 二十三、v1.8 安全、缓存与公开 API 一致性

> 与仓库 2026-07 审计修复对齐：公开链路统一 ACL、查询缓存失效闭环、前端 layout 冲突与权限缓存同步。

### 23.1 变更摘要

| 类别 | v1.7 | v1.8 |
|------|------|------|
| **公开 metadata** | 文档仍写 `getByPublishToken` | `getPublicDetail(dashboard)`，token 解析在 `PublishedDashboardAccess` |
| **公开 field-values** | 未文档化 | `GET /public/dashboards/:token/datasets/:id/fields/:name/values` + `DashboardFilterFieldPolicy` |
| **Cache Key** | 旧格式 `{datasetId}:{hash}...` | `easybi:query:u:{userId}:ds:{datasetId}:{hash}` + Redis 双索引 |
| **缓存失效** | 数据源 evictPool 删 query key | `QueryCacheInvalidator` 按 user/dataset/dashboard/datasource 分层；delete 无 chart 也 sweep |
| **版本回滚** | 先删后插 charts | `DashboardVersionService.rollback` upsert，减少中间态 |
| **前端 409 冲突** | 可能无限 auto-patch | `useLayoutAutoPatch`：409 + dirty 时 `markLayoutClean()` 停止重试；手动 sync 成功清横幅 |
| **权限变更** | 仅 invalidate query | ACL/用户/角色变更后 `forceSyncSession()` + 扩展 `invalidatePermissionAdminQueries` |
| **layout drill** | 任意 layout 变更清空 | `buildLayoutInteractionFingerprint` 忽略纯 cosmetic 变更 |

### 23.2 公开 API 鉴权链（统一）

认证态与公开链路的 **读盘 / 查数 / field-values / WebSocket** 在持有有效 `publishToken` 时经 `PublishedDashboardRequestContext` + `DashboardAccessPolicy.requirePublishedView`（publish-link：**仅校验 deny ACL**，不要求 dashboard allow ACL）；数据集/数据源仍经 `ResourceAccessService` publish-link 路径校验引用关系与 deny。认证态 `POST /dashboards/:id/query` 仍走 `requireView`。不存在匿名查数或 metadata 旁路。

### 23.3 前端 queryKeys 补充

| Key 工厂 | 用途 |
|----------|------|
| `queryKeys.publicFieldValues(...)` | 公开盘筛选器字段值 |
| `invalidatePermissionAdminQueries` | 权限管理后失效 dashboard-query、designer-batch、datasets 等 |

### 23.4 文档与代码一致性

| 检查项 | v1.7 | v1.8 |
|--------|------|------|
| Cache Key / evict | ⚠️ 与 Redis 实现不一致 | ✅ §6.2 / §6.7 |
| 公开 field-values | ⚠️ 缺失 | ✅ §8.3 / §10.6 / §21.2 |
| 用户/角色管理 UI | demo-runbook 仍写「无 CRUD 页」 | ✅ `/admin/users`、`/admin/roles`（见 development-standards §12.1） |
| **综合就绪度** | ~97% | **~98%**（以仓库为准） |

### 23.5 P2 加固（2026-07）

| 项 | 说明 |
|----|------|
| **publish_token 哈希** | DB 存 SHA-256 hex；`PublishResponse` 仍回显明文一次；V1 32 hex 明文落库可 lookup fallback |
| **publish_url** | 不再持久化含 token 的路径；列表页提示「链接仅在发布/轮换时展示」 |
| **Redis 全局 sweep** | `evictByPrefix(easybi:query:)` 先删 `easybi:query:index:*`，SCAN 删 value 并 SREM 对侧索引 |
| **Cache 指纹** | `hashBaseSql` / `hashScope` 升至 128 bit；`data_scope` JSON 键排序后 hash |
| **AdHoc 限流 TTL** | Redis 并发计数每次 acquire 刷新 EXPIRE |
| **dev JWT 默认** | `application-dev.yml` 默认 secret ≥32 字符 |

---

## 二十四、v1.9 权限进门、缓存 generation 与 JTI

> 与仓库 2026-07 审计 P2 后续修复对齐。

### 24.1 变更摘要

| 类别 | v1.8 | v1.9 |
|------|------|------|
| **Controller manage 写进门** | publish/delete 等 Controller 仍为 `*:view` | manage 类（publish/unpublish/rollback/trash/delete 等）Controller 要求全局 `*:manage`；edit 类（save/patch/update）仍为 `*:view` + Service ACL |
| **`GET /permissions/subjects`** | 鉴权仅在 Service | `@RequireAclSubjectsList` AOP + `requireListSubjectsAccess()` |
| **缓存 put 竞态** | evict 与 in-flight 无协调 | `QueryCacheCoherency` generation：`capture` → 执行 → `stillValid` 后 put |
| **JTI 跟踪** | 无 Redis 时 Map 无 TTL | 进程内 `MemoryJti` + expiresAt；**不强制** Redis 用于 JTI |

### 24.2 关键类

| 类 | 模块 | 职责 |
|----|------|------|
| `RequireAclSubjectsList` / `RequireAclSubjectsListAspect` | server.security | subjects 列表进门鉴权 |
| `QueryCacheCoherency` / `NoOpQueryCacheCoherency` | easybi-query | generation 契约 |
| `QueryCacheCoherencyService` | server.cache | Redis INCR 或内存 AtomicLong |
| `ActiveAccessTokenService` | server.security | 单活 jti；Redis 可选 |

### 24.3 文档与代码一致性

| 检查项 | v1.8 | v1.9 |
|--------|------|------|
| Controller 写权限双层 | ⚠️ 表仅列 Service | ✅ §10.5 manage/edit 分列 |
| 缓存 generation | ⚠️ 未文档化 | ✅ §6.7 |
| subjects AOP | ⚠️ Service-only | ✅ §10.5 / §8.3 |
| JTI 无 Redis | ⚠️ 无 TTL 说明 | ✅ §10.5 ActiveAccessTokenService |
| **综合就绪度** | ~98% | **~99%**（以仓库为准） |
