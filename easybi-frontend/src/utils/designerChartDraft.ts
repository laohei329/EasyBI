import type { ChartItem } from '../types/dashboard';
import type { ChartConfig, ChartQueryResult, ChartType } from '../types/chart';
import type { DatasetField } from '../types/dataset';
import { normalizePersistedChartConfig } from '../types/chart';
import { countFilledMeasures } from './chartTypeRequirements';
import type { DrillStackEntry } from '../types/interaction';
import type { DashboardQueryBody } from './dashboardQueryFilters';
import {
  filterChartFiltersByScope,
  filterRecordByChartIds,
  resolveScopedChartIds,
} from './dashboardQueryScope';
import { flattenLayoutWidgets } from './dashboardLayoutUtils';
import {
  buildDashboardQueryBody,
  type GlobalFilterInput,
  type LinkageFilter,
} from './dashboardQueryFilters';
import type { DashboardLayout } from '../types/dashboard';
import { isChartConfigQueryable } from './chartQueryReadiness';
import { hiddenWidgetIdsByTab } from './tabVisibility';

export function toDraftChartConfig(chart: ChartItem): ChartConfig {
  const chartType = (chart.chartType ?? chart.config?.chartType) as ChartType;
  const rawMeasures = (chart.config?.measures ?? []).filter((m) => (m.field_name ?? '').trim());
  let normalized = normalizePersistedChartConfig(chart.config, chartType);
  if (countFilledMeasures(rawMeasures) > 0 && countFilledMeasures(normalized.measures) === 0) {
    normalized = normalizePersistedChartConfig(
      { ...normalized, measures: rawMeasures },
      chartType,
    );
  }
  return normalized;
}

/** 配置不完整占位结果：不发 API，由设计器表单提示驱动预览 */
export function createConfigIncompleteQueryResult(chartId: string): ChartQueryResult {
  return {
    chartId,
    columns: [],
    rows: [],
    queryTimeMs: 0,
    cacheHit: false,
    configIncomplete: true,
  };
}

/** 为未查询的图表补上 configIncomplete 占位 */
export function mergeConfigIncompleteQueryResults(
  charts: ChartItem[],
  apiResults: ChartQueryResult[],
): ChartQueryResult[] {
  const byId = new Map(apiResults.map((r) => [r.chartId, r]));
  const merged = [...apiResults];
  for (const chart of charts) {
    if (!chart.datasetId || isChartConfigQueryable(chart) || byId.has(chart.id)) continue;
    merged.push(createConfigIncompleteQueryResult(chart.id));
  }
  return merged;
}

/**
 * 设计器查询范围：可见 Tab + 配置完整；不完整图表不进 widgetIds / overrides，避免后端英文校验错误。
 */
export function applyDesignerQueryScope(
  body: DashboardQueryBody,
  layout: DashboardLayout,
  charts: ChartItem[],
  tabActiveKeys: Record<string, string>,
  layoutMode: 'desktop' | 'mobile' = 'desktop',
): DashboardQueryBody {
  const hidden = hiddenWidgetIdsByTab(layout, tabActiveKeys, { layoutMode });
  const scoped = charts.filter((c) => {
    if (!isChartConfigQueryable(c)) return false;
    if (c.widgetId && hidden.has(c.widgetId)) return false;
    return true;
  });
  const scopedChartIds = resolveScopedChartIds(layout, charts, {
    tabActiveKeys,
    layoutMode,
  });
  const scopedIds = new Set(
    scoped.filter((c) => scopedChartIds.has(c.id)).map((c) => c.id),
  );
  const widgetIds = scoped
    .filter((c) => scopedIds.has(c.id))
    .map((c) => c.widgetId)
    .filter((id): id is string => !!id);

  let nextWidgetIds: string[] | undefined;
  if (scoped.length === 0) {
    nextWidgetIds = [];
  } else if (widgetIds.length > 0) {
    nextWidgetIds = widgetIds;
  }

  return {
    ...body,
    widgetIds: nextWidgetIds,
    tabActiveKeys,
    layoutMode,
    chartFilters: filterChartFiltersByScope(body.chartFilters, scopedIds),
    chartConfigOverrides: filterRecordByChartIds(body.chartConfigOverrides, scopedIds),
    draftCharts: body.draftCharts?.filter((d) => scopedIds.has(d.chartId)),
  };
}

/** 设计器批量查询：筛选 + 全图草稿 config 覆盖（画布与右侧配置双向联动） */
export function buildDesignerDashboardQuery(
  layout: DashboardLayout,
  charts: ChartItem[],
  globalFilterValues: GlobalFilterInput[],
  linkage: LinkageFilter | null,
  drillStacks: Record<string, DrillStackEntry[]> = {},
  datasetFieldsByDatasetId?: Record<string, DatasetField[]>,
  layoutMode: 'desktop' | 'mobile' = 'desktop',
  tabActiveKeys: Record<string, string> = {},
): DashboardQueryBody & { chartConfigOverrides: Record<string, ChartConfig> } {
  const queryableCharts = charts.filter((c) => isChartConfigQueryable(c));
  const draftOverrides: Record<string, ChartConfig> = {};
  for (const c of queryableCharts) {
    draftOverrides[c.id] = toDraftChartConfig(c);
  }
  const body = buildDashboardQueryBody(
    layout,
    queryableCharts,
    globalFilterValues,
    linkage,
    drillStacks,
    draftOverrides,
    datasetFieldsByDatasetId,
    { layoutMode, tabActiveKeys },
  );
  const draftCharts = queryableCharts.map((c) => ({
    chartId: c.id,
    datasetId: c.datasetId!,
    chartType: (c.chartType ?? c.config?.chartType) as ChartType,
    widgetId: c.widgetId,
  }));
  return {
    ...body,
    chartConfigOverrides: body.chartConfigOverrides ?? draftOverrides,
    draftCharts,
  };
}

/** 预览 contextKey：含筛选器 target、联动等 layout 配置（非仅 widget 数量） */
export function layoutPreviewSnapshot(layout: DashboardLayout): string {
  return JSON.stringify(
    flattenLayoutWidgets(layout).map((w) => ({
      id: w.id,
      type: w.type,
      refId: w.refId,
      config: w.config,
      linkageOutput: w.linkageOutput,
      linkageScope: w.linkageScope,
    })),
  );
}

export function chartsDraftSnapshot(charts: ChartItem[]): string {
  return JSON.stringify(
    charts.map((c) => ({
      id: c.id,
      title: c.title,
      chartType: c.chartType,
      datasetId: c.datasetId,
      config: c.config,
    })),
  );
}
