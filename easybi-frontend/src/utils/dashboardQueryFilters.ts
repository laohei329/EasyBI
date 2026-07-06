import type { ChartConfig } from '../types/chart';
import type { DatasetField } from '../types/dataset';
import type { ChartItem, DashboardLayout } from '../types/dashboard';
import type { FilterConfig } from '../types/dashboard';
import type { DrillStackEntry } from '../types/interaction';
import {
  filterChartFiltersByScope,
  resolveScopedChartIds,
  resolveScopedFilterWidgetIds,
  type DashboardQueryScopeOptions,
} from './dashboardQueryScope';
import { iterateFilterWidgets } from './dashboardLayoutUtils';
import { hiddenWidgetIdsByTab } from './tabVisibility';
import { mergeDrillConfigOverrides } from './chartInteraction';
import { linkageToChartFilters } from './linkageRules';
import { isDateRangeFilter, isRangeFilter } from './filterRangeUtils';

export interface RuntimeFilter {
  fieldName: string;
  op: 'eq' | 'between' | 'in';
  value?: string;
  valueTo?: string;
  values?: string[];
}

export interface LinkageFilter {
  fieldName: string;
  value: string;
  sourceChartId: string;
}

export interface DashboardQueryBody {
  widgetIds?: string[];
  runtimeFilters?: RuntimeFilter[];
  chartFilters?: Record<string, RuntimeFilter[]>;
  chartConfigOverrides?: Record<string, import('../types/chart').ChartConfig>;
  /** 设计器：未落库图表元数据 */
  draftCharts?: Array<{
    chartId: string;
    datasetId: string;
    chartType: import('../types/chart').ChartType;
    widgetId?: string;
  }>;
  /** Tab 激活页签，服务端 layout scope 校验用 */
  tabActiveKeys?: Record<string, string>;
  viewportWidth?: number;
  layoutMode?: 'desktop' | 'mobile';
}

export interface GlobalFilterInput {
  widgetId: string;
  fieldName: string;
  value: string;
  valueTo?: string;
  /** 树形多选 */
  values?: string[];
}

function toRuntimeFilter(
  fieldName: string,
  cfg: FilterConfig,
  value: string,
  valueTo?: string,
  values?: string[],
): RuntimeFilter | null {
  if (isRangeFilter(cfg) || isDateRangeFilter(cfg)) {
    if (!value?.trim() || !valueTo?.trim()) return null;
    return { fieldName, op: 'between', value, valueTo };
  }
  if (cfg.filterType === 'tree' || cfg.filterType === 'select') {
    const vals =
      values?.filter((v) => v?.trim()) ??
      (value?.trim() ? [value.trim()] : []);
    if (vals.length === 0) return null;
    if (vals.length === 1) return { fieldName, op: 'eq', value: vals[0] };
    return { fieldName, op: 'in', values: vals };
  }
  if (!value?.trim()) return null;
  return { fieldName, op: 'eq', value };
}

/** 全局筛选器 → runtimeFilters（按 widgetId 匹配，空值忽略；可选限定当前画布） */
export function globalFiltersToRuntime(
  layout: DashboardLayout,
  values: GlobalFilterInput[],
  scopedFilterWidgetIds?: Set<string>,
): RuntimeFilter[] {
  const out: RuntimeFilter[] = [];
  iterateFilterWidgets(layout, (w) => {
    if (scopedFilterWidgetIds && !scopedFilterWidgetIds.has(w.id)) return;
    const cfg = (w.config ?? {}) as FilterConfig;
    const v = values.find((g) => g.widgetId === w.id);
    if (!v) return;
    const targets = cfg.targetChartIds;
    if (targets && targets.length > 0) return;
    const rf = toRuntimeFilter(v.fieldName, cfg, v.value, v.valueTo, v.values);
    if (rf) out.push(rf);
  });
  return out;
}

/** 带 targetChartIds 的筛选器 → chartFilters */
export function targetedFiltersToChartMap(
  layout: DashboardLayout,
  values: GlobalFilterInput[],
  scopedFilterWidgetIds?: Set<string>,
): Record<string, RuntimeFilter[]> {
  const map: Record<string, RuntimeFilter[]> = {};
  iterateFilterWidgets(layout, (w) => {
    if (scopedFilterWidgetIds && !scopedFilterWidgetIds.has(w.id)) return;
    const cfg = (w.config ?? {}) as FilterConfig;
    const v = values.find((g) => g.widgetId === w.id);
    if (!v) return;
    const targets = cfg.targetChartIds;
    if (!targets?.length) return;
    const rf = toRuntimeFilter(v.fieldName, cfg, v.value, v.valueTo, v.values);
    if (!rf) return;
    for (const chartId of targets) {
      if (!map[chartId]) map[chartId] = [];
      map[chartId].push(rf);
    }
  });
  return map;
}

export function buildDashboardQueryBody(
  layout: DashboardLayout,
  charts: ChartItem[],
  globalFilterValues: GlobalFilterInput[],
  linkage: LinkageFilter | null,
  drillStacks: Record<string, DrillStackEntry[]> = {},
  chartConfigOverrides?: Record<string, ChartConfig>,
  datasetFieldsByDatasetId?: Record<string, DatasetField[]>,
  queryScope?: DashboardQueryScopeOptions,
): DashboardQueryBody {
  const scopedChartIds = queryScope
    ? resolveScopedChartIds(layout, charts, queryScope)
    : undefined;
  const scopedFilterWidgetIds = queryScope
    ? resolveScopedFilterWidgetIds(layout, queryScope)
    : undefined;
  const runtimeFilters = globalFiltersToRuntime(
    layout,
    globalFilterValues,
    scopedFilterWidgetIds,
  );
  let chartFilters: Record<string, RuntimeFilter[]> = {
    ...targetedFiltersToChartMap(layout, globalFilterValues, scopedFilterWidgetIds),
    ...linkageToChartFilters(layout, charts, linkage, scopedChartIds),
  };
  if (scopedChartIds) {
    chartFilters = filterChartFiltersByScope(chartFilters, scopedChartIds) ?? {};
  }
  const hasChartFilters = Object.keys(chartFilters).length > 0;
  const overrides = mergeDrillConfigOverrides(
    charts,
    drillStacks,
    chartConfigOverrides,
    datasetFieldsByDatasetId,
  );
  const hasOverrides = Object.keys(overrides).length > 0;
  return {
    runtimeFilters: runtimeFilters.length ? runtimeFilters : undefined,
    chartFilters: hasChartFilters ? chartFilters : undefined,
    chartConfigOverrides: hasOverrides ? overrides : undefined,
  };
}

/**
 * Tab 隐藏图表不参与批量查询。
 * 当前 Tab 无可见图表时发送 widgetIds: []，后端约定为空列表则不执行查询。
 */
export function withVisibleWidgetIds(
  body: DashboardQueryBody,
  layout: DashboardLayout,
  charts: ChartItem[],
  tabActiveKeys: Record<string, string>,
  queryScope: DashboardQueryScopeOptions = {},
): DashboardQueryBody {
  const scopeOpts = { tabActiveKeys, ...queryScope };
  const scopedChartIds = resolveScopedChartIds(layout, charts, scopeOpts);
  const visibleWidgetIds = charts
    .filter((c) => c.widgetId && scopedChartIds.has(c.id))
    .map((c) => c.widgetId!);
  const allWidgetIds = charts.map((c) => c.widgetId).filter((id): id is string => !!id);
  const hidden = hiddenWidgetIdsByTab(layout, tabActiveKeys, queryScope);

  if (visibleWidgetIds.length === 0) return { ...body, widgetIds: [] };
  if (hidden.size === 0 && visibleWidgetIds.length === allWidgetIds.length) return body;
  return { ...body, widgetIds: visibleWidgetIds };
}
