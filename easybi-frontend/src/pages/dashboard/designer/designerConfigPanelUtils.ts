import type { ChartItem, DashboardLayout, DashboardWidget } from '../../../types/dashboard';
import { findLayoutWidget } from '../../../utils/dashboardLayoutUtils';

export type LayoutWidgetLike = {
  id: string;
  type?: string;
  refId?: string;
};

export type ConfigPanelKind =
  | 'none'
  | 'tab'
  | 'text'
  | 'filter'
  | 'image'
  | 'divider'
  | 'web'
  | 'chart_orphan'
  | 'chart'
  | 'unresolved';

export interface ConfigPanelResolution {
  kind: ConfigPanelKind;
  widgetId?: string;
  chartId?: string;
}

const NON_CHART_WIDGET_TYPES = new Set(['filter', 'text', 'tab', 'image', 'divider', 'web']);

/** 右侧配置面板：由选中 widget 解析应展示的子面板类型 */
export function resolveConfigPanelView(
  selectedWidgetId: string | null,
  layout: DashboardLayout,
  charts: ChartItem[],
): ConfigPanelResolution {
  if (!selectedWidgetId) {
    return { kind: 'none' };
  }
  const widget = findLayoutWidget(layout, selectedWidgetId);
  if (!widget) {
    return { kind: 'none' };
  }

  const widgetType = widget.type;
  if (widgetType === 'tab') return { kind: 'tab', widgetId: widget.id };
  if (widgetType === 'text') return { kind: 'text', widgetId: widget.id };
  if (widgetType === 'filter') return { kind: 'filter', widgetId: widget.id };
  if (widgetType === 'image') return { kind: 'image', widgetId: widget.id };
  if (widgetType === 'divider') return { kind: 'divider', widgetId: widget.id };
  if (widgetType === 'web') return { kind: 'web', widgetId: widget.id };

  const chart = resolveChartForWidget(widget, charts);
  if (widgetType === 'chart' && !chart) {
    return { kind: 'chart_orphan', widgetId: widget.id };
  }
  if (!chart) {
    return { kind: 'unresolved', widgetId: widget.id };
  }
  return { kind: 'chart', widgetId: widget.id, chartId: chart.id };
}

/** 解析 widget 绑定的 ChartItem（与 DesignerConfigPanel 一致） */
export function resolveChartForWidget(
  widget: LayoutWidgetLike,
  charts: ChartItem[],
): ChartItem | undefined {
  if (widget.type && NON_CHART_WIDGET_TYPES.has(widget.type)) {
    return undefined;
  }
  if (widget.refId) {
    return charts.find((c) => c.id === widget.refId);
  }
  return charts.find((c) => c.widgetId === widget.id);
}

export function resolveChart(
  widgetId: string | null,
  layout: DashboardLayout,
  charts: ChartItem[],
): ChartItem | undefined {
  if (!widgetId) return undefined;
  const widget = findLayoutWidget(layout, widgetId);
  if (!widget) return undefined;
  return resolveChartForWidget(widget, charts);
}
