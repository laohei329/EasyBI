import { isChartType, normalizePersistedChartConfig, type ChartConfig, type ChartType } from '../types/chart';
import type { ChartItem, DashboardLayout, DashboardWidget, FilterConfig } from '../types/dashboard';
import { ensureLayoutFreeWidgets, isFreePositionMode } from './layoutFree';
import { migrateTabWidgetIdsToNested } from './tabMigration';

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
  const canvasWidth = layout.grid?.designWidth ?? 1200;
  let base: DashboardLayout = {
    ...layout,
    positionMode: layout.positionMode ?? 'grid',
    widgets: (layout.widgets ?? []).map(migrateWidgetConfig),
  };
  base = migrateTabWidgetIdsToNested(base);
  if (isFreePositionMode(base)) {
    return ensureLayoutFreeWidgets(base, canvasWidth);
  }
  return base;
}
