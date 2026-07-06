# EasyBI 开发计划

> **版本**: v1.10  
> **日期**: 2026-06-05  
> **规范**: [development-standards.md](./development-standards.md)  
> **架构**: [architecture.md](./architecture.md) v1.7  
> **帆软对照**: [finebi-alignment.md](./finebi-alignment.md)  
> **变更**: v1.10 demo-runbook / Flyway README / README / 脚本提示同步；v1.9 文档与 service/query、service/dashboard 分层对齐

---

## 目录

1. [目标与验收标准](#一目标与验收标准)
2. [当前基线](#二当前基线)
3. [Phase 1 总览](#三phase-1-总览)
4. [周计划详表](#四周计划详表)
5. [里程碑与演示脚本](#五里程碑与演示脚本)
6. [任务依赖与 PR 顺序](#六任务依赖与-pr-顺序)
7. [人力与工期](#七人力与工期)
8. [风险、降级与缓冲](#八风险降级与缓冲)
9. [后续 Phase 预览](#九后续-phase-预览)
10. [Backlog（Phase 1）](#十backlogphase-1)
11. [帆软 FineBI 对齐路线图](#十一帆软-finebi-对齐路线图)
12. [Backlog（Phase 2～4）](#十二backlogphase-24)

---

## 一、目标与验收标准

### 1.1 Phase 1（MVP）目标

交付可演示的 BI 最小闭环：

> 登录 → 管理数据源/数据集 → 创建并编辑仪表盘 → 5 种图表渲染 → 查询缓存可观测

### 1.2 演示验收标准（Definition of Done）

| # | 验收项 | 标准 |
|---|--------|------|
| 1 | 数据源 | 可添加 MySQL **与** PostgreSQL，测试连接成功，浏览 schema/表/字段 |
| 2 | 数据集 | `table` + `sql_query` 两种类型，预览 ≤100 行 |
| 3 | 图表 | bar/line/pie/table/kpi **五种 chart_type 正确渲染**；配置经 **编辑页表单** 或 seed/API 写入 |
| 4 | 仪表盘 | UI **新建/编辑** + POST/PUT API；固定 layout（无拖拽）；version 冲突 **409** |
| 5 | 查询 | QueryEngine 单图 + 批量；Redis L2 cache hit 可观测（日志或响应头） |
| 6 | 权限 | JWT 登录；admin 读写 / viewer 只读；未登录 **401**；**Week 1 末**起业务 API 鉴权 |
| 7 | 部署 | `ci-build.sh` 通过；Compose 可启动全栈 |
| 8 | 明确不做 | 无拖拽设计器、无导出、无 MinIO、无行级权限、无 ACL 表、无 Caffeine |

### 1.3 Phase 1 图表配置策略

| 方式 | Phase 1 | 说明 |
|------|---------|------|
| Flyway V3 seed | ✅ | 预置「销售概览」+ 5 个 chart 的 ChartConfig |
| 仪表盘编辑 | ✅ | `/dashboards/:id/design` 拖拽设计器（`/edit` 重定向至 design） |
| ChartPlugin 注册表 | ✅ | `easybi-frontend/src/plugins/charts/`，查看与编辑共用 |
| API 写入 config | ✅ | `PUT /dashboards/:id` 全量保存 |
| 拖拽设计器 + 联动 | ❌ | Phase 2 |

---

## 二、当前基线

| 项 | 状态 |
|----|------|
| Monorepo + mvnw + Flyway V1（元数据库 MySQL 8，四方言） | ✅ |
| `GET /api/v1/health` | ✅ |
| 前端 Vite + antd/router/axios/zustand/react-query | ✅ |
| MyBatis-Plus / Security / JWT | ✅ |
| 登录页 + AppLayout + 三栏菜单 | ✅ |
| 演示账号（dev `DevSeedUserBootstrap`；Flyway 不插入 SQL 种子用户） | ✅ admin/admin123、viewer/viewer123 |
| 数据源 CRUD + 适配器 + 元数据 API + 管理页 | ✅ |
| 数据集 CRUD + **编辑** + 预览 | ✅ |
| QueryEngine + Redis L2 + query API | ✅ |
| 仪表盘 新建/编辑/查看 + ChartPlugin | ✅ |
| RBAC（JWT 权限 + `*:view`/`*:manage`）+ MySQL 演示数据 + CI | ✅ |
| 安全加固（ChartConfig 白名单、query 鉴权、信号量限流等） | ✅ |
| **Phase 2 设计器**（`/dashboards/:id/design`） | ✅ |
| 拖拽栅格、撤销重做、草稿预览、`chartConfigOverrides` | ✅ |
| 图表类型 12 类（含 gauge/progress）+ 布局 image/divider + 按钮/输入筛选 | ✅ |
| **Phase 2.5 组件对齐**：area/环图/日期粒度/数值区间/系列槽/多度量/重置筛选 | ✅ |
| 筛选器：下拉、日期区间、树形多选 → SQL（eq/between/in） | ✅ |
| 组件联动（点击图表 Cross-Filter）+ 清除联动 | ✅ |
| 布局组件：文本、Tab 容器 | ✅ |
| Phase 2.3：筛选器/联动配置面板、`linkageOutput` | ✅ |
| Phase 2.3：字段树点选、图表样式面板 | ✅ |
| Phase 2.3：服务端 Excel 导出、Caffeine L3、PATCH layout | ✅ |
| Phase 3：行级权限、join/union、ACL、发布/公开、版本回滚、计算字段、下钻跳转 | ✅ 核心 |
| **第四轮审计修复**（四波：安全 / 设计器 / 认证 / 测试） | ✅ 已完成 |

---

## 三、Phase 1 总览

### 3.1 推荐排期（2 人：1 后端 + 1 前端，**6 周**）

```
Week 1  依赖落地 + M1 认证      bootstrap-deps / JWT / 登录页 / Security 全站生效
Week 2  M2 数据源               CRUD + 适配器 + 元数据 + 数据源页
Week 3  M3 数据集               CRUD + SemanticResolver + 预览 + 数据集页
Week 4  M4 QueryEngine          ChartSQLBuilder + Redis + query API
Week 5  M5 仪表盘与图表         Dashboard API + ChartPlugin + Viewer
Week 6  M6 集成演示             seed + RBAC 细化 + CI + 彩排
```

### 3.2 模块估时

| 模块 | 内容 | 人日 |
|------|------|------|
| M0 | 依赖落地 + 前端壳 | 2 |
| M1 | 认证 + R + 异常 | 4 |
| M2 | 数据源 | 4 |
| M3 | 数据集 | 4 |
| M4 | QueryEngine | 5 |
| M5 | 仪表盘 + 5 plugins | 5 |
| M6 | RBAC + CI + seed | 3 |
| **合计** | | **27 人日** |

- **2 人 × 6 周 ≈ 60 人日**容量 → 27 人日可行，有余量  
- **1 人全栈** → 建议 **7～8 周**，或启用 §8.2 降级方案压缩为 6 周

---

## 四、周计划详表

### Week 1 — M0 + M1：依赖 + 认证（不含数据源）

| 天 | 后端 | 前端 |
|----|------|------|
| D1 | P1-023：pom 加 MyBatis-Plus、Security、JWT、JDBC | P1-026：npm 加 antd/echarts/router/query/zustand/axios |
| D2 | P1-003：`R<T>`、`BizException`、GlobalExceptionHandler | P1-023：`AppLayout`、路由骨架 |
| D3 | P1-001/002：JWT 登录/刷新；V2 seed admin/viewer | P1-024：登录页 + token 拦截器 |
| D4 | Security 过滤链；白名单 health/auth | 登录联调；菜单：数据源/数据集/仪表盘 |
| D5 | 集成测试：401/登录成功；**全站 API 鉴权生效** | 空页面占位 + 403/401 处理 |

**出口**：未登录访问 `/api/v1/datasources` 返回 401；admin 可登录进入主界面。

---

### Week 2 — M2：数据源

| 天 | 任务 | 产出 |
|----|------|------|
| D1 | MyBatis-Plus + `BiDataSource` CRUD | P1-004 |
| D2 | `DataSourceAdapter` + MySQL/PG 适配器 | P1-005 |
| D3 | `ConnectionPoolManager` + `SensitiveEncryptor` | P1-006/007 |
| D4 | Schema/Table/Column 元数据 API | P1-008 |
| D5 | 前端数据源列表 + 新建/测试/浏览 | 端到端外部数据源（MySQL 或 PG） |

**出口**：UI 可管理外部数据源并浏览表结构。

---

### Week 3 — M3：数据集

| 天 | 任务 | 产出 |
|----|------|------|
| D1 | Dataset + Field CRUD；`table` 类型 | P1-009 |
| D2 | `sql_query` + SELECT 白名单 | P1-009 |
| D3 | `SemanticResolver` + 单元测试 | P1-010 |
| D4 | Preview API + schema_snapshot | P1-011 |
| D5 | 前端数据集页 + 预览 + **编辑** | 端到端预览 |

**出口**：1 个 table + 1 个 sql_query 数据集可预览；后端单元测试 + 本地联调脚本验收。

---

### Week 4 — M4：QueryEngine

| 天 | 任务 | 产出 |
|----|------|------|
| D1 | `ChartSQLBuilder` + bar 单测 | P1-012 |
| D2 | `SQLDialectResolver` MySQL/PG | P1-013 |
| D3 | `QueryEngine` + `SQLInjectionGuard` | P1-014 |
| D4 | Redis `QueryCache` + Key 生成（`RedisQueryCache`） | P1-015 |
| D5 | `service/query/*` + `QueryConcurrencyLimiter` | P1-016 |

**出口**：curl 查询 chart；Redis 可见 `easybi:query:*` key。

---

### Week 5 — M5：仪表盘 + 图表

| 天 | 任务 | 产出 |
|----|------|------|
| D1 | POST/GET/PUT dashboard + 409 事务 | P1-017/028 |
| D2 | V3 seed：固定 layout + 5 chart config | P1-022/030 |
| D3 | ChartPlugin 全注册（bar/line/pie/table/kpi） | P1-018 |
| D4 | `DashboardViewer` + `ChartWidget` 插件化渲染 | P1-019 |
| D5 | 仪表盘 **新建/编辑页** + 批量 query | P1-017/028 |

**出口**：打开 seed 仪表盘，5 种图表有数据（依赖 Week 3/4 数据集）。

---

### Week 6 — M6：集成 + 演示

| 天 | 任务 | 产出 |
|----|------|------|
| D1 | viewer 只读：`hasPermission` 控制按钮；API `*:view` | P1-020 |
| D2 | MySQL + PG 双数据源端到端 | 双数据源验收 |
| D3 | GitHub Actions + `ci-build.sh` | P1-021 |
| D4 | 插件 README、`demo-runbook`、Maven `-parameters` | 文档与构建 |
| D5 | **Phase 1 演示彩排** | §1.2 + `docs/demo-runbook.md` |

---

## 五、里程碑与演示脚本

### 5.1 里程碑（避免与模块 M1～M6 混淆，用 **Gate** 命名）

| Gate | 周末 | 标志 |
|------|------|------|
| **G1** | W1 | 登录 + 全站鉴权 |
| **G2** | W2 | 数据源 UI 可用 |
| **G3** | W3 | 数据集预览 |
| **G4** | W4 | Query API + Redis |
| **G5** | W5 | 5 图表 dashboard |
| **G6** | W6 | 演示验收 |

### 5.2 演示脚本（5 分钟）

1. admin 登录  
2. 展示「演示 MySQL」数据源，浏览 `demo_orders` 字段  
3. 打开「销售订单」数据集，预览 10 行  
4. 打开 seed「销售概览」仪表盘  
5. 柱状图 / 饼图 / KPI 有数据；刷新展示 cache hit  
6. viewer 登录：无「新建数据源」入口，仪表盘只读  

---

## 六、任务依赖与 PR 顺序

```mermaid
flowchart TD
    M0[M0 依赖落地] --> M1[M1 认证]
    M1 --> M2[M2 数据源]
    M2 --> M3[M3 数据集]
    M3 --> M4[M4 QueryEngine]
    M4 --> M5[M5 仪表盘]
    M1 --> M5
    M5 --> M6[M6 集成]
    M4 --> M6
```

### 建议 PR 顺序（更新）

```
0. chore/bootstrap-deps          # P1-023～026，Week 1 D1
1. feat/auth-jwt                 # P1-001～003, 024
2. feat/datasource-crud          # P1-004～008
3. feat/dataset-preview          # P1-009～011
4. feat/query-engine             # P1-012～016
5. feat/dashboard-api            # P1-017, 028
6. feat/chart-plugins-viewer     # P1-018～019
7. chore/seed-demo-dashboard     # P1-022, 030
8. feat/rbac-viewer-readonly     # P1-020
9. chore/ci-workflow             # P1-021
```

---

## 七、人力与工期

| 配置 | 建议周期 | 说明 |
|------|----------|------|
| 1 后端 + 1 前端 | **6 周** | 推荐 |
| 1 全栈 | **7～8 周** | 或启用降级方案 6 周 |
| 2 后端 + 1 前端 | **5 周** | Week 4/5 并行度高 |

---

## 八、风险、降级与缓冲

### 8.1 风险

| 风险 | 应对 |
|------|------|
| SQL 方言差异 | Week 4 D2 方言测试；演示使用 MySQL |
| 排期延误 | Week 6 含 1 天 buffer |
| 前后端契约漂移 | PR 必过 development-standards §11 |

### 8.2 降级方案（仍保持可演示）

若需压进 **5 周 / 1 人**：

1. 外部 MySQL **延后**至 Week 6，演示仅用元库 + demo_orders  
2. `sql_query` 数据集延后，仅 `table` 类型  
3. kpi 图表用最简数字卡片  
4. CI（P1-021）降为 P1，手动跑 `ci-build.sh`  
5. Vitest 跳过  

### 8.3 不可降级项

- JWT 全站鉴权（G1）  
- QueryEngine 管道 + Redis L2  
- seed 仪表盘 5 种 chart_type 渲染  
- Dashboard 409 乐观锁  

---

## 九、后续 Phase 预览

> 与帆软 FineBI 逐项对照见 [finebi-alignment.md](./finebi-alignment.md)；任务编号见 [§十二](#十二backlogphase-24)。

| Phase | 周期 | 状态 | 核心交付 |
|-------|------|------|----------|
| Phase 1 MVP | 6 周 | ✅ 已完成 | 数据源/数据集/查询/5+图表/表单编辑仪表盘 |
| **Phase 2.1** | ~2 周 | ✅ 已完成 | 筛选器驱动查询、联动、设计器草稿查询 |
| **Phase 2.2** | ~2 周 | ✅ 已完成 | 散点图、S2 透视表、文本、Tab、树形/日期筛选 |
| **Phase 2.3** | ~2 周 | ✅ 核心完成 | 筛选/联动配置 UI、字段树、样式、Excel 导出、L3、PATCH layout |
| **Phase 2.4** | ~2 周 | ✅ 完成 | 扩展图表、布局组件、筛选、分组表、主题背景 |
| **Phase 3** | ~4 周 | 🚧 核心已落地 | 行级权限、join/union、ACL、发布态、版本快照 |
| **Phase 4** | 按需 | 待规划 | 地图、OLAP、多租户|

### 9.1 推荐实施顺序

```
Phase 2.3（导出 + 配置体验）
    → Phase 2.4（图表扩展）
    → Phase 3（数据权限 + 建模 + 发布）
    → Phase 4（地图 / OLAP / 运维）
```

---

## 十、Backlog（Phase 1）

| ID | 标题 | 模块 | 周 | 优先级 |
|----|------|------|-----|--------|
| P1-023 | pom：MyBatis-Plus + Security + JWT + JDBC | M0 | W1 | P0 |
| P1-024 | 登录页 + JWT 拦截器 | M0 | W1 | P0 |
| P1-025 | common：`R<T>` + `BizException` | M1 | W1 | P0 |
| P1-026 | npm：antd + echarts + router + query + zustand + axios | M0 | W1 | P0 |
| P1-001 | Spring Security + JWT 登录/刷新 | M1 | W1 | P0 |
| P1-002 | Flyway V2 种子用户/角色 | M1 | W1 | P0 |
| P1-003 | GlobalExceptionHandler | M1 | W1 | P0 |
| P1-004 | DataSource CRUD | M2 | W2 | P0 |
| P1-005 | MySQL + PostgreSQL Adapter | M2 | W2 | P0 |
| P1-006 | ConnectionPoolManager | M2 | W2 | P0 |
| P1-007 | SensitiveEncryptor AES | M2 | W2 | P0 |
| P1-008 | 元数据 Schema/Table/Column API | M2 | W2 | P0 |
| P1-009 | Dataset CRUD (table + sql_query) | M3 | W3 | P0 |
| P1-010 | SemanticResolver | M3 | W3 | P0 |
| P1-011 | Dataset preview API | M3 | W3 | P0 |
| P1-012 | ChartSQLBuilder | M4 | W4 | P0 |
| P1-013 | SQLDialectResolver | M4 | W4 | P0 |
| P1-014 | QueryEngine + SQLInjectionGuard | M4 | W4 | P0 |
| P1-015 | Redis QueryCache L2（`RedisQueryCache`） | M4 | W4 | P0 |
| P1-016 | 查询应用层 + 限流（`ChartQueryExecutor` / `QueryConcurrencyLimiter`） | M4 | W4 | P0 |
| P1-017 | Dashboard GET/PUT + 409 | M5 | W5 | P0 |
| P1-028 | Dashboard POST 创建 | M5 | W5 | P0 |
| P1-018 | ChartPlugin ×5 | M5 | W5 | P0 |
| P1-019 | DashboardViewer + AppLayout 菜单 | M5 | W5 | P0 |
| P1-020 | viewer 只读 / admin 读写 | M6 | W6 | P0 |
| P1-021 | GitHub Actions CI | M6 | W6 | P1 |
| P1-022 | V3 seed 演示 dashboard + 数据集 | M6 | W5-6 | P0 |
| P1-029 | 演示用 MySQL 样例表 demo_orders（Flyway V6） | M6 | W6 | P1 |
| P1-030 | 文档化 Phase 1 图表 seed 策略 | M5 | W5 | P1 |

---

## 十一、帆软 FineBI 对齐路线图

### 11.1 已对齐能力（无需重复开发）

| 帆软能力域 | EasyBI 对应 |
|------------|-------------|
| 数据源管理 | MySQL / PostgreSQL + 元数据浏览 |
| 数据集 | table + sql_query + 预览 |
| 自助仪表盘 | 设计器拖拽 + 查看器 |
| 柱/线/饼/散点/KPI | ChartPlugin + ECharts |
| 明细表 / 透视表 | table + pivot（@antv/s2） |
| 过滤组件（基础） | 下拉、日期区间、树形多选 |
| 图表联动（基础） | 点击维度筛选其他图 |
| Tab / 文本 | layout widget |

### 11.2 差距清单（待添加）

#### A. 设计器体验（高优先级，Phase 2.3～2.4）

| # | 帆软能力 | 待办 | 计划 Phase |
|---|----------|------|------------|
| A1 | 筛选器绑定字段、影响范围 | 筛选器配置面板；`targetChartIds` 可视化 | 2.3 |
| A2 | 联动拓扑配置 | `linkageOutput` + `linkageScope` 持久化 + 环检测 | 2.3 |
| A3 | 下钻 / 跳转 | 维度下钻、外链参数 | 3 |
| A4 | 字段拖拽入槽 | 数据集字段树 → 维度/度量 | 2.3 |
| A5 | 图表样式 | 颜色、图例、标签、条件格式 | 2.3 |
| A6 | 主题 / 仪表盘背景 | `theme_config` 面板 | 2.4 |

#### B. 组件库（Phase 2.4）

| # | 帆软组件 | 待办 |
|---|----------|------|
| B1 | 雷达图、漏斗图 | 新增 ChartPlugin |
| B2 | 仪表盘图、进度条 | KPI 扩展或新 plugin |
| B3 | 组合图 / 双轴 | ECharts 多 series 配置 |
| B4 | 分组表 | 表格聚合展示 |
| B5 | 图片、分割线、Web 组件 | layout widget |
| B6 | 按钮 / 文本输入筛选 | filterType 扩展 |

#### C. 导出与性能（Phase 2.3）

| # | 帆软能力 | 待办 |
|---|----------|------|
| C1 | 导出 Excel / PDF | 服务端 `POST /export/*` + MinIO |
| C2 | 仪表盘定时推送 | 任务队列（Phase 4） |
| C3 | 元数据本地缓存 | Caffeine L3 |
| C4 | 纯布局保存 | `PATCH /dashboards/:id/layout` |

#### D. 数据建模（Phase 3）

| # | 帆软能力 | 待办 |
|---|----------|------|
| D1 | 多表关联 join | `join_model` 数据集 |
| D2 | 表合并 union | union 数据集 |
| D3 | 计算字段 / 公式 | FormulaParser + 白名单 AST |
| D4 | 同比环比 | `quick_calc`（ResultTransformer） |
| D5 | Excel/CSV 上传 | 已取消（项目范围外） |
| D6 | 业务包 / 指标目录 | 指标元数据表（可选） |

#### E. 权限与发布（Phase 3）

| # | 帆软能力 | 待办 |
|---|----------|------|
| E1 | 行级数据权限 | PermissionGuard 注入 QueryEngine |
| E2 | 资源 ACL | `bi_resource_permission` |
| E3 | 发布态 vs 草稿 | publish workflow |
| E4 | 公开链接 / 嵌入 | `publish_token` |
| E5 | 版本历史 | 版本快照表 + 回滚 UI |

#### F. 高级与运维（Phase 4）

| # | 帆软能力 | 待办 |
|---|----------|------|
| F1 | 地图 | 区域/点/流向图 plugin |
| F2 | OLAP / 多维分析 | 多维模型 + 切片器 |
| F3 | 多租户 | **已取消**（V1 无 tenant_id；见 architecture §1.3 规划） |
| F4 | 实时刷新 | WebSocket `/ws/dashboard/{id}` |
| F5 | 审计日志 | 操作审计表 |
| F6 | 慢查询监控 | Metrics + 告警 |
| F7 | 移动端布局 | 响应式 / 独立移动主题 |
| F8 | ClickHouse / Hive 等 | 新 DataSourceAdapter |

### 11.3 Phase 2.3 验收标准（建议）

| # | 验收项 | 标准 |
|---|--------|------|
| 1 | 筛选器配置 | 设计器可选字段、绑定目标图表列表并持久化 |
| 2 | 联动配置 | 可配置联动源/目标；保存到 `layout_config.widgets` |
| 3 | 字段树 | 从数据集字段列表拖拽/点击填入维度/度量 |
| 4 | 样式（最小） | 图表标题/颜色/图例至少 3 项可配置并预览 |
| 5 | 导出 | `POST /export/chart/:id/excel` 返回文件；PNG 可走服务端 |
| 6 | 缓存 | 元数据 Schema 变更后 Caffeine 失效可观测 |
| 7 | 布局 PATCH | 仅拖拽布局不 upsert chart 时 version 仍 409 保护 |

### 11.4 Phase 3 验收标准（建议）

| # | 验收项 | 标准 |
|---|--------|------|
| 1 | 行级权限 | viewer 仅能见 scope 内数据；SQL 注入 RLS 条件 |
| 2 | join 数据集 | 两表 join 配置可预览、可建图 |
| 3 | 计算字段 | 数据集新增 formula 字段，查询结果正确 |
| 4 | ACL | 无权限用户 403；目录级授权 |
| 5 | 发布 | 草稿保存 vs 发布版本；查看器默认读已发布 |

---

## 十二、Backlog（Phase 2～4）

### Phase 2.3 — 设计器体验 + 导出（~2 周）

| ID | 标题 | 模块 | 优先级 |
|----|------|------|--------|
| P2-301 | 筛选器配置面板（字段、targetChartIds） | 前端设计器 | P0 |
| P2-302 | 联动拓扑 UI + `linkageOutput`/`linkageScope` 持久化 | 前端+layout | P0 |
| P2-303 | 数据集字段树 + 维度/度量点选 | 前端设计器 | P0 |
| P2-304 | 图表样式面板（颜色/图例/标题） | ChartPlugin | P1 |
| P2-305 | Caffeine L3 元数据缓存 | 后端 cache | P1 |
| P2-306 | `PATCH /dashboards/:id/layout` | 后端 API | P1 |
| P2-307 | 服务端导出 Excel/PNG | 后端 export + MinIO | P0 |
| P2-308 | 导出 API 验收脚本 | scripts | P1 |

### Phase 2.5 — 组件对齐帆软（~1 周）

| ID | 标题 | 模块 | 优先级 | 状态 |
|----|------|------|--------|------|
| P2-501 | 面积图 area plugin | 前端+SQL | P0 | ✅ |
| P2-502 | 环图 pieStyle.ring | 前端 | P1 | ✅ |
| P2-503 | 日期维度粒度 day/month/year | 前后端 SQL | P0 | ✅ |
| P2-504 | 数值区间筛选 range（rangeVariant: input/slider） | 前端+filter | P1 | ✅ |
| P2-505 | 系列维度槽 + 多度量渲染 | 设计器+图表 | P0 | ✅ |
| P2-506 | 重置全部筛选按钮 | 查看器+设计器 | P1 | ✅ |
| P2-507 | Web/iframe 布局组件 | layout widget | P2 | ✅ |
| P2-508 | 筛选器级联依赖 | filter | P2 | ✅ |

### Phase 2.4 — 组件扩展（~2 周）

| ID | 标题 | 模块 | 优先级 |
|----|------|------|--------|
| P2-401 | 雷达图 plugin | 前端+SQL | P1 |
| P2-402 | 漏斗图 plugin | 前端+SQL | P1 |
| P2-403 | 仪表盘图/进度条 plugin | 前端 | P2 |
| P2-404 | 组合图/双轴配置 | ECharts | P2 |
| P2-405 | 图片/分割线 layout widget | 前端 | P2 |
| P2-406 | 按钮/输入框筛选器 | 前端+filter | P2 |
| P2-407 | 分组表 | 前端 table | P2 |
| P2-408 | 仪表盘主题/背景配置 | theme_config | P2 |

### Phase 3 — 企业级（~4 周）

| ID | 标题 | 模块 | 优先级 |
|----|------|------|--------|
| P3-001 | 行级权限 PermissionGuard 接入查询 | 后端 query | P0 |
| P3-002 | join_model 数据集 | 后端 dataset | P0 |
| P3-003 | union 数据集 | 后端 dataset | P1 |
| P3-004 | 计算字段 FormulaParser | 后端+前端 | P1 |
| P3-005 | `bi_resource_permission` ACL | 后端+前端 | P0 |
| P3-006 | 发布态 / publish_token | 后端+前端 | P1 |
| P3-007 | 版本历史与回滚 | 后端+前端 | P2 |
| P3-008 | Excel/CSV 文件数据源 | — | 已取消（不做 MinIO/上传/文件表） |
| P3-009 | 下钻 / 跳转参数 | 前端联动 | P2 |

### Phase 2.6 — 帆软差距补齐（当前）

| ID | 标题 | 模块 | 状态 |
|----|------|------|------|
| P2-601 | 地图 chart plugin | 前端+SQL | ✅ |
| P2-602 | 滑块筛选（range + rangeVariant=slider） | 前端+filter | ✅ |
| P2-603 | 字段拖拽绑定 | 设计器 | ✅ |
| P2-604 | KPI 同环比 | 前后端 SQL | ✅ |
| P2-605 | 表格条件格式 | 前端 table | ✅ |

### Phase 2.7 — 组件深化（当前）

| ID | 标题 | 模块 | 状态 |
|----|------|------|------|
| P2-701 | 条形图（bar orientation=horizontal，合并原 hbar） | 前端+SQL | ✅ |
| P2-702 | 图表预警线 + 系列条件着色 | ECharts | ✅ |
| P2-703 | 透视表行/列小计合计 | S2 pivot | ✅ |
| P2-704 | KPI 同环比 PostgreSQL 方言 | 后端 ChartSqlDialect | ✅ |
| P2-705 | 词云 + 热力图 | 前端 plugin | ✅ |

### Phase 3.5 — 第四轮审计修复（2026-06-01）

> 依据第四轮深度代码审计，分四波实施；详见 [component-audit.md](./component-audit.md)。

| 波次 | 范围 | 项 | 状态 |
|------|------|-----|------|
| **第 1 波** | 安全 / 数据完整性 | P0-1 join selectFields 白名单；P0-2 TenantGuard + dataset ACL；P0-3 jumpNavigation / 图片 URL 消毒；P1-4 数据源 host SSRF | ✅ |
| **第 2 波** | 设计器竞态 + 布局安全 | P1-1 PATCH 读 `getState().layoutConfig`；P1-2 refetch 保护 dirty；P1-3 undo/redo/save 取消 PATCH + epoch；P2-8 save 读 `getState().version`；**P1-9 iframe 去 `allow-same-origin`**；**P2-7 保存校验扩展 Web/Image/Tab/联动** | ✅ |
| **第 3 波** | 认证 / 权限 | P1-6 登录 tenant；P1-7 refresh 轮换；P1-8 JWT 权限为准 | ✅ |
| **第 4 波** | 测试 + 打磨 | JoinModelSqlBuilder / SqlQueryValidator 单测；跨租户 IDOR 集成测试；jumpNavigation / layoutPatchEpoch 前端单测 | ✅ |

**第 2 波布局校验补充（P2-7 / P1-9）**

| 层 | 文件 | 行为 |
|----|------|------|
| 前端 | `webUrl.ts` | `validateExternalUrl` 阻断 localhost/内网；`IFRAME_SANDBOX` 不含 `allow-same-origin` |
| 前端 | `validateLayoutWidget.ts` + `validateDashboard.ts` | 保存前校验 image/web URL、text 内容、Tab 引用、筛选影响范围、联动环路 |
| 前端 | `DashboardGrid.tsx` | iframe 使用 `IFRAME_SANDBOX` + `referrerPolicy="no-referrer"` |
| 后端 | `LayoutConfigValidator.java` | Tab `widgets` 嵌套、filter `targetChartIds`、linkage 环路二遍校验 |

### Phase 3.6 — 死代码清理（2026-06-01）

| 类别 | 已删除 |
|------|--------|
| 未引用页面/工具 | `PlaceholderPage.tsx`、`pivotTable.ts`、`filterOps.ts`、`plugins/charts/index.ts` |
| Store 死 API | `isAdmin`、`setLayoutConfig`、`getChartByWidget/Id`、`setLinkageHighlight`、`clearAllDrillStacks`、公开 `pushHistory` |
| 冗余导出 | `configMigration.ts` re-export 块、`registry.migrateChartConfig`、`chartMarks.isBarHorizontal` re-export |
| 未用检测函数 | `chartHasLegacySchema` / `filterHasLegacySchema` / `dashboardHasLegacySchema` |
| API | 移除 `POST .../schema-migrate`、`legacySchemaPending`；**保留** `POST .../unpublish` |
| 遗留 SQL | `sql/demo/` 手动脚本（已由 Flyway V6 替代，目录已删） |
| 废弃别名 | `resolveDimKey` → 雷达图改用 `resolveCategoryKey` |

**仍保留**：无 legacy 运行时迁移；V16 一次性清理存量 `hbar`。

### Phase 3.8 — Legacy 退场 + 入口合并（2026-06-01）

| 项 | 变更 |
|----|------|
| Auth | `AuthBootstrap` 单次 `hydrate`，移除 App/ProtectedRoute 重复调用 |
| 编辑入口 | 删除 `DashboardEditPage`；`/edit` → `/design` |
| Legacy JSON | 移除 hbar/numberRange/conditionFormat 迁移分支；保存校验仍拒绝旧字段 |
| API | 移除 `POST .../schema-migrate`、`legacySchemaPending` |
| DB | Flyway **V16** 将存量 `hbar` 更新为 `bar` |

### Phase 3.9 — 部署简化 + 死代码清理（2026-06-03）

| 项 | 变更 |
|----|------|
| Docker | 删除 `docker/`（Dockerfile、compose、nginx） |
| CI | `build` + 四方言 Flyway + prod-smoke + opt-in `testcontainers`（见 `architecture.md` §18.7） |
| 脚本 | 保留 `init-db` / `start-dev` / `acceptance-integration`；删除 6 个无引用验收/MySQL 脚本 |
| 前端 | 删除未用族 helpers（`asPieConfig`、`toWideChartConfig` 等） |
| 文档 | 第十八章/演示 runbook 对齐本机 MySQL 流程 |

### Phase 4 — 高级（按需）

| ID | 标题 | 模块 | 优先级 |
|----|------|------|--------|
| P4-001 | 地图 chart plugin | 前端 | ✅ → P2-601 |
| P4-002 | 同环比 quick_calc | 后端 query | ✅ → P2-604 |
| P4-003 | WebSocket 仪表盘推送 | 后端+前端 | P3 |
| P4-004 | 多租户 tenant 隔离 | 全栈 | **已取消**（当前单租户 + 资源 ACL） |
| P4-005 | 审计日志 | 后端 | P2 |
| P4-006 | ClickHouse 适配器 | 后端 datasource | P3 |
| P4-007 | 移动端布局 | 前端 | P3 |
| P4-008 | 定时报表任务 | 后端 job | P3 |

---

## 附录：与 architecture 章节映射

| 模块 | architecture |
|------|--------------|
| 数据源 | 二、2.1～2.3 |
| 数据集 | 三、3.2 |
| 图表 | 四、4.1；八、8.3 seed 策略见 §1.3 |
| QueryEngine | 六、6.1～6.9 |
| 安全 | 十 |
| 部署 | 十一、十八 |

---

## 修订记录

| 版本 | 变更 |
|------|------|
| v1.0 | 初版 5 周计划 |
| v1.1 | 6 周双人人日；Week1 仅 M0+M1；DoD/seed 策略；Backlog P1-023～030；Gate 里程碑；降级方案 |
| v1.3 | 图表 ChartPlugin 全组件化；仪表盘/数据集编辑 UI；安全与权限加固；`demo-runbook` |
| v1.4 | 帆软对齐 Phase 2.1：`finebi-alignment.md`、筛选器+联动查询、V8 演示筛选器 |
| v1.5 | §十一帆软差距路线图；§十二 P2～P4 Backlog；基线更新 Phase 2 能力 |
| v1.6 | §Phase 3.5 第四轮审计四波修复（含 iframe sandbox、布局保存校验扩展 Web/Image/Tab/联动） |
| v1.7 | §Phase 3.6 死代码清理审计与删除清单 |
| v1.8 | Legacy 退场、编辑入口合并、schema-migrate 移除 |
| v1.9 | 文档与 service/query、service/dashboard 分层对齐 |
| v1.10 | demo-runbook / Flyway README / README prod 说明、脚本提示与 architecture v1.7 同步 |
