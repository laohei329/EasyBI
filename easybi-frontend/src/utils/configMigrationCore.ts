import { isChartType, normalizePersistedChartConfig, type ChartConfig, type ChartType } from '../types/chart';
import type { ChartItem, DashboardLayout, DashboardWidget, FilterConfig } from '../types/dashboard';

export function isBarHorizontal(config: ChartConfig): boolean {
  return isChartType(config, 'bar') && config.barStyle?.orientation === 'horizontal';
}

export function migrateChartConfig(config: ChartConfig, chartType?: string): ChartConfig {
  const type = (chartType ?? config.chartType) as ChartType;
  return normalizePersistedChartConfig(
    {
      ...config,
      dimensions: [...(config.dimensions ?? [])],
      measures: [...(config.measures ?? [])],
    },
    type,
  );
}

export function migrateChartItem(chart: ChartItem): ChartItem {
  const config = migrateChartConfig(chart.config, chart.chartType);
  return {
    ...chart,
    chartType: config.chartType ?? chart.chartType,
    config,
  };
}

export function migrateFilterConfig(config: FilterConfig): FilterConfig {
  const next: FilterConfig = { ...config };
  if ((next.filterType ?? 'select') === 'range' && !next.rangeVariant) {
    next.rangeVariant = 'input';
  }
  return next;
}

function migrateWidgetConfig(widget: DashboardWidget): DashboardWidget {
  if (widget.type !== 'filter' || !widget.config) return widget;
  return {
    ...widget,
    config: migrateFilterConfig(widget.config as FilterConfig),
  };
}

export function migrateLayoutConfig(layout: DashboardLayout): DashboardLayout {
  return {
    ...layout,
    widgets: (layout.widgets ?? []).map(migrateWidgetConfig),
  };
}
