import type { ChartConfig } from '../types/chart';
import type { ChartItem, DashboardLayout, DashboardWidget } from '../types/dashboard';
import { flattenLayoutWidgets } from './dashboardLayoutUtils';

export interface KpiWidgetBounds {
  defaultW: number;
  defaultH: number;
}

const KPI_DEFAULT_W = 4;
const KPI_DEFAULT_H = 4;
const KPI_COMPARE_DEFAULT_H = 4;

/** 新建指标卡时的建议栅格尺寸（无最小宽高限制） */
export function resolveKpiWidgetBounds(config?: ChartConfig): KpiWidgetBounds {
  const compareEnabled = config?.kpiCompare?.enabled === true;
  return {
    defaultW: KPI_DEFAULT_W,
    defaultH: compareEnabled ? KPI_COMPARE_DEFAULT_H : KPI_DEFAULT_H,
  };
}

export function isKpiChart(chart?: Pick<ChartItem, 'chartType'> | null): boolean {
  return chart?.chartType === 'kpi';
}

export function withKpiWidgetBounds(
  widget: DashboardWidget,
  _chart?: ChartItem | null,
  _layout?: DashboardLayout | null,
): DashboardWidget {
  return widget;
}

/** @deprecated 不再强制指标卡最小尺寸；保留 API 兼容 */
export function applyKpiBoundsToLayout(layout: DashboardLayout, _chart: ChartItem): DashboardLayout {
  return layout;
}

export function findChartWidget(layout: DashboardLayout, chart: ChartItem): DashboardWidget | undefined {
  return flattenLayoutWidgets(layout).find(
    (w) => w.type === 'chart' && (w.refId === chart.id || w.id === chart.widgetId),
  );
}
