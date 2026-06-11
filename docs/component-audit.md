# 组件审计与校验契约

> 统一 EasyBI 图表 / 筛选器 / 布局组件的配置契约，合并重复逻辑。

## 1. 组件清单

| 分类 | 数量 | 类型 |
|------|------|------|
| 图表 | 17 | bar(含 orientation), line, area, pie, scatter, radar, funnel, combo, gauge, progress, table, group_table, pivot, kpi, map, heatmap, wordcloud |
| 筛选器 | 6 | select, tree, dateRange, range(+variant), button, input |
| 布局 | 6 | text, image, divider, tab, web, filter |

## 2. 单一契约（Single Source of Truth）

| 层 | 文件 | 职责 |
|----|------|------|
| 持久化宽类型 | `types/chart.ts` → `ChartConfig` | API/Store JSON，各类型专用字段可并存 |
| 族级收窄类型 | `types/chartConfigFamilies.ts` | 7 族 / `ChartConfigFor<T>`，供插件与设计器子模块 |
| 设计器桥接 | `designer/designerChartConfig.ts` | `normalizePersistedChartConfig`、`narrowFormConfig`、`defaultFormatTarget` 等 |
| 维度/样式工具 | `chartConfigFamilies.ts` | `FieldBindingChartConfig`、`pruneForeignChartFields`、`stripEmptyFieldBindings`、`normalizePersistedChartConfig` 等 |
| 前端契约 | `chartTypeRequirements.ts` | 各 chartType 维度/系列/度量 min/max + features（**运行时 SOT**） |
| 前端校验 | `validateChartConfig.ts` + `validateDashboard.ts` | foreign / legacy / 槽位；`formatForeignChartFieldWarnings` 供设计器非阻断提示 |
| 前端迁移 | `configMigrationCore.ts` + `configMigration.ts` | 纯迁移逻辑 / 仪表盘级 normalize（含 layout sync） |
| 筛选校验 | `validateFilterConfig.ts` | 筛选器字段/滑块/rangeVariant |
| 布局校验 | `validateLayoutWidget.ts` | image/web/text/tab/联动/影响范围 |
| 外链安全 | `webUrl.ts` | http(s) + 内网阻断；`IFRAME_SANDBOX` 无 same-origin |
| 后端契约 | `ChartTypeRequirements.java` | 与前端对齐的结构校验 |
| 后端 Foreign | `ChartConfigForeignFieldsValidator.java` | normalize 前显式拒绝无关配置键（与前端 `validateForeignChartFields` 对齐） |
| 后端布局 | `LayoutConfigValidator.java` + `DashboardSaveValidator.java` | layout schema + formatRules 族 + legacy 字段 |
| 后端规范化 | `DashboardConfigNormalizer.java` + `ChartConfigNormalizer.java` | 保存/读取/回滚：`ChartConfigNormalizer.normalize`（族 prune + 空槽 strip） |
| 后端安全 | `ChartConfigSanitizer.java` | 字段白名单 + 调用 ChartTypeRequirements |

## 3. 已合并的重复逻辑

| 原重复 | 合并后 |
|--------|--------|
| `bar` + `hbar` | 单插件 `bar` + `barStyle.orientation` |
| `conditionFormat` + `chartSeriesFormat` | `formatRules[]` + `target: cell\|series` |
| `numberRange` + `slider` | `filterType=range` + `rangeVariant` |
| 设计器/简易编辑双份 migrate | API 层 `normalizeDashboardDetail` 单点规范化 |

## 4. 强制规范化与保存阻断

### 4.1 保存时序（前后端）

```mermaid
sequenceDiagram
  participant UI as 设计器
  participant FE as 前端校验
  participant API as DashboardCrudService
  participant Norm as ChartConfigNormalizer
  participant Val as SaveValidator + Sanitizer

  UI->>FE: collectDashboardValidationIssues
  Note over FE: foreign + legacy + 槽位（阻断）
  FE-->>UI: 非空则 message.error，不请求 API
  Note over UI: formatForeignChartFieldWarnings 仅 warning，不阻断编辑/预览
  UI->>API: PUT save（normalizeDashboardForSave 后）
  API->>Val: validateChartDtoBeforeNormalize（foreign + chartType 一致）
  alt foreign / legacy 违规
    Val-->>UI: 400 BizException
  end
  API->>Norm: normalizeChart（prune + strip）
  API->>Val: validateChartConfig + 数据集白名单
  API-->>UI: 200 持久化
```

| 时机 | 行为 |
|------|------|
| GET 仪表盘 | 响应经 `normalizeDashboardDetail` → `ChartConfigNormalizer.normalize`（静默清理，不报错） |
| 设计器编辑 | `formatForeignChartFieldWarnings` 非阻断 warning；预览 `toDraftChartConfig` 静默 normalize |
| 设计器保存 | `collectDashboardValidationIssues` 阻断（含 foreign / legacy / 槽位） |
| PUT 保存 API | `validateForeignChartFields` → `normalize` → `validateChartConfig` + 白名单 |
| 版本回滚 | 快照写入前同样 foreign 校验 + normalize |

## 5. Legacy 兼容层（已退场 v1.8）

| 废弃项 | 现状 |
|--------|------|
| `hbar` chartType | Flyway V16 + 保存校验拒绝；使用 `bar` + `barStyle.orientation` |
| `numberRange`/`slider` filterType | 仅 `range` + `rangeVariant`；保存校验拒绝旧类型 |
| `conditionFormat`/`chartSeriesFormat` | 前后端保存均拒绝；使用 `formatRules` |
| `/dashboards/:id/edit` | 重定向至 `/design` |
| `POST .../unpublish` | 已实现（取消发布公开链接）；`schema-migrate` 已移除 |

## 6. 测试

| 范围 | 文件 |
|------|------|
| 前端校验 | `validateChartConfig.test.ts`、`validateDashboard.test.ts`（vitest） |
| 前端迁移 | `configMigration.test.ts` |
| 后端 Foreign | `ChartConfigForeignFieldsValidatorTest.java` |
| 后端规范化 | `DashboardConfigNormalizerTest.java`、`ChartConfigNormalizerTest.java` |
| 后端保存校验 | `DashboardSaveValidatorTest.java`、`ChartConfigForeignFieldsValidatorTest.java` |

## 7. 本地开发与脚本（v1.9 起）

| 脚本 | 用途 |
|------|------|
| `scripts/init-db.ps1` | Flyway 迁移（需本机 MySQL，`application-dev.yml`） |
| `scripts/start-demo.ps1` | init-db + 演示说明 |
| `scripts/start-dev.ps1` | 启动前后端（读 `.env` 端口） |
| `scripts/dev.ps1` / `dev.sh` | `init-db` / `start` / `dev` 入口 |
| `scripts/acceptance-integration.ps1` | 前后端联调 API 验收 |
| `scripts/ci-build.sh` | CI：backend verify + frontend build |
| `make dev` / `make init-db` | 跨平台 Make 入口 |

> 已删除：`docker/`、无引用的 `acceptance-*.ps1`（phase/demo/designer）及 `test-mysql.ps1`。  
> Testcontainers 为 **opt-in**：本地/CI 设置 `EASYBI_TESTCONTAINERS=true` 运行 `ExternalMysqlQuerySmokeIT`（见 `.github/workflows/ci.yml` 的 `testcontainers` job）。
