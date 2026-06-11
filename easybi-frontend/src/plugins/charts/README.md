# 图表插件（ChartPlugin）

> 图表类型契约与后端 `chart_type` / `ChartSQLBuilder` 对齐，见 [architecture.md](../../../../docs/architecture.md) §5。

新增一种图表类型：

1. 在 `plugins/charts/` 新建 `xxxPlugin.ts`，实现 `ChartPlugin`（或使用 `createEchartsPlugin`）。
2. 在 `registry.ts` 的 `loaders` 对象中注册懒加载入口（并更新 `CHART_TYPE_LABELS`）。
3. 在前端 `types/chart.ts` 的 `ChartType` 与 `utils/chartTypeRequirements.ts` 中补充槽位契约。
4. 在后端 `ChartTypes.ALL`、`ChartTypeRequirements` 与 `ChartSQLBuilder` 中支持同一 type 字符串。

**已内置类型**：`bar`(柱/条) `line` `area` `pie` `scatter` `radar` `funnel` `combo` `gauge` `progress` `table` `group_table` `pivot` `kpi` `map` `heatmap` `wordcloud`  
**布局组件**（非 chart）：`text` `image` `divider` `tab` `filter`（下拉/日期/树形/按钮/文本/滑块）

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
