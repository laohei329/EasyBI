# EasyBI × 帆软 FineBI 对齐设计

> **版本**: v1.1 · **日期**: 2026-06-05  
> 在 [architecture.md](./architecture.md) **v1.7** 基础上，将组件模型、交互与排期按帆软 BI 能力分层对齐。

## 1. 组件 taxonomy（与帆软对照）

| 帆软分类 | 帆软典型组件 | EasyBI | 状态 |
|----------|-------------|--------|------|
| **图表** | 柱/条/线/面积/饼/环/散点/雷达/漏斗/组合/地图/词云/热力… | bar(含 **orientation** 柱/条), line, area, pie, scatter, radar, funnel, combo, gauge, progress, map, **heatmap**, **wordcloud** | ⚠️ 缺桑基、瀑布等 |
| **表格** | 明细表、透视表、分组表 | table, pivot(S2), group_table | ✅ |
| **筛选器** | 下拉、树、日期、**数值区间/滑块**、按钮、文本 | select, tree, dateRange, **range**(+variant), button, input | ✅ |
| **指标** | KPI、仪表盘、进度条 | kpi(**同环比**), gauge, progress | ✅ |
| **布局** | 文本、图片、Tab、分割线、Web | text, image, tab, divider, **web** | ✅ |
| **容器** | Tab、移动端 | tab | ⚠️ 无移动布局 |

### 1.1 图表插件清单（17 类）

`listChartPlugins()` 自动注册；**柱状图/条形图**共用 `bar` 插件，由 `barStyle.orientation` 区分（`vertical` / `horizontal`）。

| chart_type | 中文 | 系列槽位 | 多度量 | 日期粒度 |
|------------|------|----------|--------|----------|
| bar | 柱状图 | ✅ | ✅ | ✅ |
| line | 折线图 | ✅ | ✅ | ✅ |
| area | 面积图 | ✅ | ✅ | ✅ |
| pie | 饼图/环图 | — | — | — |
| scatter | 散点图 | ✅ | ✅ | ✅ |
| combo | 组合图 | ✅ | ✅ | ✅ |
| radar / funnel | 雷达/漏斗 | — | 多度量 | — |
| table / pivot / group_table | 表格类 | 行/列槽 | — | — |
| kpi / gauge / progress | 指标类 | — | 单度量 | — |
| map | 地图 | — | 单度量 | — |
| heatmap | 热力图 | ✅ | 单度量 | — |
| wordcloud | 词云 | — | 单度量 | — |

> 存量 `hbar` 已迁移为 `bar` + `barStyle.orientation=horizontal`。

### 1.2 筛选器清单（6 类 + range variant）

| filterType | 帆软对应 | SQL op | 说明 |
|------------|----------|--------|------|
| select | 下拉（多选） | eq / in | |
| dateRange | 日期区间 | between | |
| range | 数值区间/滑块 | between | `rangeVariant`: input / slider |
| tree | 树形多选 | in |
| button | 按钮组 | eq |
| input | 文本 | eq |

### 1.3 Phase 2.5 组件对齐（当前迭代）

| ID | 组件/能力 | 状态 |
|----|-----------|------|
| C-01 | 面积图 `area` | ✅ |
| C-02 | 环图（pieStyle.ring） | ✅ |
| C-03 | 日期维度粒度 年/月/日 | ✅ |
| C-04 | 数值区间筛选 | ✅ |
| C-05 | 系列维度槽位（X轴+图例） | ✅ |
| C-06 | 多度量并列渲染 | ✅ |
| C-07 | 重置全部筛选 | ✅ |
| C-08 | Web/iframe 组件 | ✅ |
| C-09 | 地图 chart | ✅ |
| C-10 | 筛选器级联依赖 | ✅ |
| C-11 | 滑块筛选 | ✅ |
| C-12 | 字段拖拽绑定 | ✅ |
| C-13 | KPI 同环比 | ✅ |
| C-14 | 表格条件格式（formatRules cell） | ✅ |
| C-15 | 条形图（bar + orientation=horizontal） | ✅ |
| C-16 | 图表预警线/系列着色 | ✅ |
| C-17 | 透视表小计合计 | ✅ |
| C-18 | 词云/热力图 | ✅ |

## 2. 交互模型（帆软核心 → EasyBI 实现）

### 2.1 全局筛选器（FineBI：过滤组件）

- **持久化**：`layout_config.widgets[]`，`type=filter`，`config.fieldName` + `targetChartIds`（`bi_chart.id` 数组；空=当前画布可见范围内全部图表）。
- **运行时**：前端 `runtimeFilters` → `POST /query/dashboard/{id}` → SQL `WHERE`。
- **状态**：设计器/查看器共用；保存仪表盘时写入 layout。
- **重置**：工具栏「重置筛选」清空全部 filter widget 值。

### 2.2 组件联动（Cross-Filtering）

- **触发**：点击图表维度扇区/柱条 → `linkageFilter { fieldName, value }`。
- **作用范围**：
  - `linkageScope=all`（默认）：无规则时联动除源图外全部图表。
  - `linkageScope=explicit`：仅 `linkageOutput` 指定目标；保存时须至少一条完整规则。
- **取消**：再次点击空白或工具栏「清除联动」。
- **持久化拓扑**：`widget.linkageOutput` + `linkageScope`。

### 2.3 设计器

| 能力 | 帆软 | EasyBI |
|------|------|--------|
| 拖拽栅格 | ✅ | ✅ 12 列 |
| 组件面板 | 全量分类 | 图表+筛选+布局按钮 |
| 属性面板 | 数据+样式 | 字段树 + 维度/**系列**/度量槽 + 样式 |
| 实时预览 | ✅ | ✅ debounce + 草稿 config |
| 撤销/重做 | ✅ | ✅ 内存栈 |
| 发布/主题 | ✅ | ✅ publish_token + theme_config |
| 字段绑定 | 拖拽入槽 | ✅ 拖拽 + 点选 |

## 3. 分阶段排期（建议 10～12 周）

### Phase 2.1 — 筛选与联动 ✅

### Phase 2.2 — 组件扩展 ✅

### Phase 2.3 — 导出与配置体验 ✅ 核心

### Phase 2.4 — 更多组件 ✅

### Phase 2.5 — 组件对齐帆软 ✅

- [x] 面积图、环图、日期粒度、数值区间筛选、重置筛选
- [x] 系列维度 + 多度量
- [x] Web/iframe 布局组件、筛选器级联依赖

### Phase 2.6 — 差距补齐 ✅

- [x] 地图 chart、滑块筛选、字段拖拽、KPI 同环比、条件格式

### Phase 2.7 — 组件深化 ✅

- [x] 条形图、预警线/系列着色、透视表小计、PG 同环比方言、词云/热力

### Phase 3 — 数据权限与建模 ✅ 核心

### Phase 4 — 高级分析（按需）

- 地图、OLAP、多租户、WebSocket、审计、移动端

## 4. API 契约（筛选/联动）

```json
POST /api/v1/query/dashboard/{dashboardId}
{
  "widgetIds": [],
  "runtimeFilters": [
    { "fieldName": "region", "op": "eq", "value": "华东" }
  ],
  "chartFilters": {
    "chart-line": [{ "fieldName": "region", "op": "eq", "value": "华东" }]
  },
  "chartConfigOverrides": {
    "chart-line": {
      "dimensions": [{ "field_name": "order_date", "dateGranularity": "month" }]
    }
  }
}
```

`chartConfig.filters`（持久化）与 `runtimeFilters`（会话）合并后进入 `ChartSQLBuilder`。

## 5. 新增图表类型流程（与帆软「扩展图表」一致）

1. `plugins/charts/*Plugin.ts` 注册 View + editor + defaultConfig  
2. `ChartTypes.java` / `ChartConfigSanitizer` 白名单  
3. `ChartSQLBuilder` GROUP BY 分支（若需聚合）  
4. 组件面板 `listChartPlugins()` 自动出现  

详见 `easybi-frontend/src/plugins/charts/README.md`。
