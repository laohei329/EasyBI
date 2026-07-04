# 图表插件（ChartPlugin）

> 图表类型契约与后端 `chart_type` / `ChartSQLBuilder` 对齐，见 [architecture.md](../../../../docs/architecture.md) §5。

## 新增图表类型（当前：手工注册）

1. 在 `plugins/charts/` 新建 `xxxPlugin.ts`，实现 `ChartPlugin`（或使用 `createEchartsPlugin`）。
2. 在 `registry.ts` 的 `loaders` 对象中注册懒加载入口（并更新 `CHART_TYPE_LABELS`）。
3. 在前端 `types/chart.ts` 的 `ChartType` 与 `utils/chartTypeRequirements.ts` 中补充槽位契约。
4. 在后端 `ChartTypes.ALL`、`ChartTypeRequirements` 与 `ChartSQLBuilder` 中支持同一 type 字符串。
5. 若允许匿名公开页展示，还需加入 `ChartTypes.PUBLIC_ALLOWED` 与前端 `constants/publicPublish.ts`。

**已内置类型**：`bar`(柱/条) `line` `area` `pie` `scatter` `radar` `funnel` `combo` `gauge` `progress` `table` `pivot` `kpi` `map` `heatmap` `wordcloud`

| 类型 | 展示名 | 说明 |
|------|--------|------|
| `table` | 表格 | 无度量=明细列；有度量=分组汇总（历史 `group_table` 已合并入 `table`） |
| `pivot` | 透视表 | @antv/s2 行列透视 |
| `group_table` | — | **仅遗留读取**；持久化/API 写入前规范化为 `table` |

**布局组件**（非 chart，见 [layout/README.md](../../components/dashboard/layout/README.md)）：`text` `image` `divider` `tab` `filter` `web`

## 长期演进（未实现）

- **后端 ChartType SPI**：以 Java `ServiceLoader` 或 Spring 条件 Bean 注册 `ChartSQLBuilder` 片段，避免每增一型改 `ChartTypes` 硬编码。
- **配置化 SQL 模板**：简单图表由 YAML/JSON 描述维度/度量槽位与 SQL 片段，复杂型仍走 SPI。

```ts
// ECharts 示例
export const scatterPlugin = createEchartsPlugin('scatter', '散点图', (config, data) => ({ ... }));

// 自定义 React 视图示例
export const myPlugin: ChartPlugin = {
  type: 'my',
  label: '自定义',
  editor: { showDimensions: true, showMeasures: false },
  defaultConfig: () => ({ chartType: 'my', dimensions: [], measures: [] }),
  View: MyChartView,
};
```
