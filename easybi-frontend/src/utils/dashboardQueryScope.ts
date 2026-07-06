import type { ChartItem, DashboardLayout } from '../types/dashboard';
import type { RuntimeFilter } from './dashboardQueryFilters';
import {
  activeLayoutWidgets,
  flattenWidgetsFromRoots,
  viewerLayoutWidgets,
} from './dashboardLayoutUtils';
import { hiddenWidgetIdsByTab } from './tabVisibility';

export interface DashboardQueryScopeOptions {
  tabActiveKeys?: Record<string, string>;
  layoutMode?: 'desktop' | 'mobile';
  viewportWidth?: number;
}

/** 当前画布 + Tab 可见性下的可查询 chartId 集合 */
export function resolveScopedChartIds(
  layout: DashboardLayout,
  charts: ChartItem[],
  options: DashboardQueryScopeOptions = {},
): Set<string> {
  const roots =
    options.viewportWidth != null
      ? viewerLayoutWidgets(layout, options.viewportWidth)
      : activeLayoutWidgets(layout, options.layoutMode ?? 'desktop');
  const onCanvas = new Set(
    flattenWidgetsFromRoots(roots)
      .filter((w) => w.type === 'chart')
      .map((w) => w.id),
  );
  const hidden = options.tabActiveKeys
    ? hiddenWidgetIdsByTab(layout, options.tabActiveKeys, options)
    : new Set<string>();
  return new Set(
    charts
      .filter(
        (c) => c.widgetId && onCanvas.has(c.widgetId) && !hidden.has(c.widgetId),
      )
      .map((c) => c.id),
  );
}

export function filterRecordByChartIds<T>(
  record: Record<string, T> | undefined,
  ids: Set<string>,
): Record<string, T> | undefined {
  if (!record) return undefined;
  const filtered = Object.fromEntries(
    Object.entries(record).filter(([id]) => ids.has(id)),
  );
  return Object.keys(filtered).length > 0 ? filtered : undefined;
}

export function filterChartFiltersByScope(
  chartFilters: Record<string, RuntimeFilter[]> | undefined,
  scopedChartIds: Set<string>,
): Record<string, RuntimeFilter[]> | undefined {
  if (!chartFilters) return chartFilters;
  if (scopedChartIds.size === 0) return undefined;
  const filtered = Object.fromEntries(
    Object.entries(chartFilters).filter(([chartId]) => scopedChartIds.has(chartId)),
  );
  return Object.keys(filtered).length > 0 ? filtered : undefined;
}

/** 当前 desktop/mobile 画布上的筛选器 widget id */
export function resolveScopedFilterWidgetIds(
  layout: DashboardLayout,
  options: DashboardQueryScopeOptions = {},
): Set<string> {
  const roots =
    options.viewportWidth != null
      ? viewerLayoutWidgets(layout, options.viewportWidth)
      : activeLayoutWidgets(layout, options.layoutMode ?? 'desktop');
  const hidden = options.tabActiveKeys
    ? hiddenWidgetIdsByTab(layout, options.tabActiveKeys, options)
    : new Set<string>();
  return new Set(
    flattenWidgetsFromRoots(roots)
      .filter((w) => w.type === 'filter' && !hidden.has(w.id))
      .map((w) => w.id),
  );
}
