import { useEffect, useMemo, useState, type RefObject } from 'react';
import type { ChartQueryResult } from '../types/chart';
import type { DashboardDetail, DashboardLayout } from '../types/dashboard';
import type { DrillStackEntry } from '../types/interaction';
import type { GlobalFilterValue, LinkageFilterState } from '../stores/useDashboardStore';
import {
  iterateFilterWidgets,
  measureDashboardGridContainerWidth,
  resolveViewerGridWidth,
} from '../utils/dashboardLayoutUtils';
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
  /** 是否拉取数据集字段（公开页勿用，会触发 401 并重定向登录） */
  loadDatasetFields?: boolean;
}

/** 查看器 / 公开页共用的筛选、Tab、queryBody 初始化。 */
export function useDashboardRuntime(
  dashboard: DashboardDetail | undefined,
  searchParams: URLSearchParams,
  options: DashboardRuntimeOptions = {},
) {
  const enableInteraction = options.enableInteraction ?? false;
  const loadDatasetFields = options.loadDatasetFields ?? true;
  const [globalFilters, setGlobalFilters] = useState<GlobalFilterValue[]>([]);
  const [linkageFilter, setLinkageFilter] = useState<LinkageFilterState | null>(null);
  const [drillStacks, setDrillStacks] = useState<Record<string, DrillStackEntry[]>>({});
  const [tabActiveKeys, setTabActiveKeys] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!dashboard) return;
    const filters: GlobalFilterValue[] = [];
    iterateFilterWidgets(dashboard.layoutConfig, (w) => {
      const fieldName = (w.config as { fieldName?: string })?.fieldName ?? '';
      if (fieldName) {
        filters.push({ widgetId: w.id, fieldName, value: '', valueTo: '' });
      }
    });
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
    () =>
      loadDatasetFields
        ? (dashboard?.charts.map((c) => c.datasetId).filter((id): id is string => !!id) ?? [])
        : [],
    [dashboard?.charts, loadDatasetFields],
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

export type DashboardGridWidthMode = 'design' | 'view';

export interface UseDashboardGridWidthOptions {
  layout?: DashboardLayout | null;
  mode?: DashboardGridWidthMode;
}

export function useDashboardGridWidth(
  containerRef: RefObject<HTMLElement | null>,
  deps: unknown[] = [],
  options?: UseDashboardGridWidthOptions,
) {
  const [widths, setWidths] = useState({ gridWidth: 900, containerWidth: 900 });
  const mode = options?.mode ?? 'design';
  const designWidth = options?.layout?.grid?.designWidth;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const layout = options?.layout;
    const update = () => {
      const containerWidth = measureDashboardGridContainerWidth(el);
      const gridWidth =
        mode === 'view'
          ? resolveViewerGridWidth(containerWidth, layout)
          : containerWidth;
      setWidths({ gridWidth, containerWidth });
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mode, designWidth, ...deps]);

  return widths;
}

export type { DashboardLayout };
