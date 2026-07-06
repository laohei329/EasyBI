import { isChartType, normalizePersistedChartConfig, type ChartConfig, type ChartType } from '../types/chart';
import type { ChartItem, DashboardLayout, DashboardWidget, FilterConfig, TabConfig } from '../types/dashboard';
import { ensureLayoutFreeWidgets, isFreePositionMode } from './layoutFree';
import { migrateTabWidgetIdsToNested, stripTabPaneLegacyFields } from './tabLayoutUtils';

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

function sanitizeWidgetForSave(widget: DashboardWidget): DashboardWidget {
  let next = widget;
  if (next.type === 'filter' && next.config) {
    next = { ...next, config: migrateFilterConfig(next.config as FilterConfig) };
  }
  if (next.type === 'tab' && next.config) {
    const cfg = next.config as TabConfig;
    next = {
      ...next,
      config: {
        ...cfg,
        tabs: (cfg.tabs ?? []).map((tab) => ({
          ...stripTabPaneLegacyFields(tab),
          widgets: (tab.widgets ?? []).map(sanitizeWidgetForSave),
        })),
      },
    };
  }
  return next;
}

export function migrateLayoutConfig(layout: DashboardLayout): DashboardLayout {
  const canvasWidth = layout.grid?.designWidth ?? 1200;
  let base: DashboardLayout = migrateTabWidgetIdsToNested(layout);
  base = {
    ...base,
    positionMode: base.positionMode ?? 'grid',
    widgets: (base.widgets ?? []).map(sanitizeWidgetForSave),
    mobile: base.mobile
      ? {
          ...base.mobile,
          widgets: (base.mobile.widgets ?? []).map(sanitizeWidgetForSave),
        }
      : base.mobile,
  };
  if (isFreePositionMode(base)) {
    return ensureLayoutFreeWidgets(base, canvasWidth);
  }
  return base;
}
