import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { ChartQueryResult } from '../types/chart';
import type { DashboardDetail, DashboardLayout } from '../types/dashboard';
import type { DrillStackEntry } from '../types/interaction';
import type { GlobalFilterValue, LinkageFilterState } from '../stores/useDashboardStore';
import {
  buildDashboardQueryBody,
  withVisibleWidgetIds,
} from '../utils/dashboardQueryFilters';
import { useDatasetFieldsMap } from './useDatasetFieldsMap';
import {
  globalFiltersFromSearchParams,
  mergeGlobalFiltersWithParams,
} from '../utils/jumpNavigation';

export interface DashboardRuntimeOptions {
  /** 启用联动/下钻状态（查看器）；公开页为 false */
  enableInteraction?: boolean;
}

/** 查看器 / 公开页共用的筛选、Tab、queryBody 初始化。 */
export function useDashboardRuntime(
  dashboard: DashboardDetail | undefined,
  searchParams: URLSearchParams,
  options: DashboardRuntimeOptions = {},
) {
  const enableInteraction = options.enableInteraction ?? false;
  const [globalFilters, setGlobalFilters] = useState<GlobalFilterValue[]>([]);
  const [linkageFilter, setLinkageFilter] = useState<LinkageFilterState | null>(null);
  const [drillStacks, setDrillStacks] = useState<Record<string, DrillStackEntry[]>>({});
  const [tabActiveKeys, setTabActiveKeys] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!dashboard) return;
    const filters = dashboard.layoutConfig.widgets
      .filter((w) => w.type === 'filter')
      .map((w) => ({
        widgetId: w.id,
        fieldName: (w.config as { fieldName?: string })?.fieldName ?? '',
        value: '',
        valueTo: '',
      }))
      .filter((f) => f.fieldName);
    const fromUrl = globalFiltersFromSearchParams(dashboard.layoutConfig, searchParams);
    setGlobalFilters(mergeGlobalFiltersWithParams(filters, fromUrl));
    if (enableInteraction) {
      setLinkageFilter(null);
      setDrillStacks({});
    }
    const tabs: Record<string, string> = {};
    dashboard.layoutConfig.widgets.forEach((w) => {
      if (w.type === 'tab') {
        const cfg = w.config as { tabs?: { key: string }[] };
        tabs[w.id] = cfg.tabs?.[0]?.key ?? '';
      }
    });
    setTabActiveKeys(tabs);
  }, [dashboard, searchParams, enableInteraction]);

  const datasetIds = useMemo(
    () => dashboard?.charts.map((c) => c.datasetId).filter((id): id is string => !!id) ?? [],
    [dashboard?.charts],
  );
  const datasetFieldsByDatasetId = useDatasetFieldsMap(datasetIds);

  const queryBody = useMemo(() => {
    if (!dashboard) return {};
    const body = buildDashboardQueryBody(
      dashboard.layoutConfig,
      dashboard.charts,
      globalFilters,
      enableInteraction ? linkageFilter : null,
      enableInteraction ? drillStacks : {},
      undefined,
      datasetFieldsByDatasetId,
    );
    return withVisibleWidgetIds(body, dashboard.layoutConfig, dashboard.charts, tabActiveKeys);
  }, [
    dashboard,
    globalFilters,
    linkageFilter,
    drillStacks,
    tabActiveKeys,
    enableInteraction,
    datasetFieldsByDatasetId,
  ]);

  const queryBodyKey = JSON.stringify(queryBody);

  const queryMapFromResults = (results: ChartQueryResult[]) => {
    const m = new Map<string, ChartQueryResult>();
    results.forEach((r) => m.set(r.chartId, r));
    return m;
  };

  return {
    globalFilters,
    setGlobalFilters,
    linkageFilter,
    setLinkageFilter,
    drillStacks,
    setDrillStacks,
    tabActiveKeys,
    setTabActiveKeys,
    queryBody,
    queryBodyKey,
    queryMapFromResults,
  };
}

export function useGridWidth(containerRef: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  const [gridWidth, setGridWidth] = useState(900);
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setGridWidth(Math.max(320, el.clientWidth - 16));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, deps);
  return gridWidth;
}

export type { DashboardLayout };
