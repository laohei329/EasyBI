# 布局 Widget 扩展清单

布局组件（非 `ChartPlugin`）当前在多处硬编码注册，新增类型需按下列文件逐项对齐。

## 扩展步骤

1. **类型**：在 `types/dashboard.ts` 的 `DashboardWidget.type` 联合类型中增加新字面量，并定义 `XxxConfig`。
2. **校验**：`utils/validateLayoutWidget.ts` 增加 config 规则（若需持久化字段）。
3. **设计器面板**：`pages/dashboard/designer/DesignerConfigPanel.tsx` / `designerConfigPanelUtils.ts` 的 `NON_CHART_WIDGET_TYPES` 与配置子面板。
4. **组件面板**：`pages/dashboard/designer/ComponentPanel.tsx` 拖拽项与 `designerComponentDrop.ts` 默认尺寸。
5. **栅格渲染**：`components/dashboard/grid/widgets/staticGridWidgets.tsx` 注册 React 视图。
6. **自由画布**（若支持）：`components/dashboard/DashboardFreeCanvas.tsx` 与 `dashboard-free.css`。
7. **Tab 子画布**：`components/dashboard/TabPaneGrid.tsx` 内嵌 widget 渲染路径。
8. **后端**（若 layout 影响查询）：通常无需改；筛选器类需确认 `FilterConfig` 与公开页行为。

## 已内置 layout 类型

| type | 说明 |
|------|------|
| `filter` | 下拉/日期/树形/按钮/文本/滑块筛选 |
| `text` | 富文本/标题 |
| `image` | 图片 |
| `divider` | 分隔线 |
| `tab` | 多页签容器 |
| `web` | iframe 嵌入 |

## 长期演进（未实现）

抽象 `LayoutWidgetPlugin`（与 `ChartPlugin` 对称：`type`、`defaultConfig`、`View`、`DesignerPanel`），统一注册于 `layout/registry.ts`，替代上述分散改动。
