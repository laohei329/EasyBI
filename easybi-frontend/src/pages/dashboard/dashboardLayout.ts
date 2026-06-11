import { defaultChartConfig, getChartPlugin } from '../../plugins/charts/registry';
import type { ChartType } from '../../types/chart';
import type { ChartItem, DashboardLayout, DashboardWidget } from '../../types/dashboard';

const DEFAULT_GRID = { cols: 12, rowHeight: 30, compactType: 'vertical' as const, margin: [8, 8] };

export function defaultLayout(): DashboardLayout {
  return { grid: { ...DEFAULT_GRID, margin: [8, 8] }, background: '#f5f5f5', widgets: [] };
}

/** 根据图表列表同步 layout.widgets（保留 filter/tab/text 等非图表组件，仅更新图表 widget）。 */
export function syncLayoutWidgets(
  layout: DashboardLayout,
  charts: ChartItem[],
): DashboardLayout {
  const nonChartWidgets = layout.widgets.filter((w) => w.type !== 'chart');
  const chartWidgets: DashboardWidget[] = charts.map((chart, _index) => {
    const existing = layout.widgets.find(
      (w) => w.type === 'chart' && (w.refId === chart.id || w.id === chart.widgetId),
    );
    if (existing) {
      return { ...existing, id: chart.widgetId, type: 'chart', refId: chart.id };
    }
    const allWidgets = [...nonChartWidgets, ...layout.widgets.filter((w) => w.type === 'chart')];
    const y = allWidgets.reduce((max, w) => Math.max(max, w.y + w.h), 0);
    const chartCount = charts.length;
    return {
      id: chart.widgetId,
      type: 'chart',
      refId: chart.id,
      x: (chartCount % 2) * 6,
      y,
      w: 6,
      h: 8,
    };
  });
  return {
    grid: layout.grid ?? DEFAULT_GRID,
    background: layout.background,
    widgets: [...nonChartWidgets, ...chartWidgets],
  };
}

export function newChartId(): string {
  return crypto.randomUUID();
}

export function newWidgetId(): string {
  return `w-${crypto.randomUUID().slice(0, 8)}`;
}

export function emptyChartConfig(chartType: ChartType): ChartItem['config'] {
  return defaultChartConfig(chartType) as ChartItem['config'];
}

export function defaultChartType(): ChartType {
  return getChartPlugin('bar')!.type;
}
