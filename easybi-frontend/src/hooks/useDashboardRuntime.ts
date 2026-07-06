import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { ChartQueryResult } from '../types/chart';
import type { DashboardDetail, DashboardLayout } from '../types/dashboard';
import type { DrillStackEntry } from '../types/interaction';
import type { GlobalFilterValue, LinkageFilterState } from '../stores/useDashboardStore';
import { defaultTabActiveKeys } from '../utils/tabVisibility';
import { iterateFilterWidgets, measureDashboardGridContainerWidth, resolveViewerGridWidth, buildLayoutInteractionFingerprint } from '../utils/dashboardLayoutUtils';
import {
  buildDashboardQueryBody,
  withVisibleWidgetIds,
} from '../utils/dashboardQueryFilters';
import { resolveScopedChartIds, filterChartFiltersByScope, filterRecordByChartIds } from '../utils/dashboardQueryScope';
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
  /** 查看器视口宽度，用于 mobile/desktop 查询 scope 与渲染对齐 */
  viewportWidth?: number;
}

function buildAllLayoutFilterDefaults(
  layout: DashboardDetail['layoutConfig'],
): GlobalFilterValue[] {
  const filters: GlobalFilterValue[] = [];
  iterateFilterWidgets(layout, (w) => {
    const fieldName = (w.config as { fieldName?: string })?.fieldName ?? '';
    if (fieldName) {
      filters.push({ widgetId: w.id, fieldName, value: '', valueTo: '' });
    }
  });
  return filters;
}

function reconcileFiltersWithDefaults(
  defaults: GlobalFilterValue[],
  prev: GlobalFilterValue[],
): GlobalFilterValue[] {
  const prevByWidget = new Map(prev.map((f) => [f.widgetId, f]));
  return defaults.map((d) => {
    const existing = prevByWidget.get(d.widgetId);
    if (!existing) return d;
    return {
      ...d,
      value: existing.value,
      valueTo: existing.valueTo,
      values: existing.values,
    };
  });
}

/** 查看器 / 公开页共用的筛选、Tab、queryBody 初始化。 */
export function useDashboardRuntime(
  dashboard: DashboardDetail | undefined,
  searchParams: URLSearchParams,
  options: DashboardRuntimeOptions = {},
) {
  const enableInteraction = options.enableInteraction ?? false;
  const loadDatasetFields = options.loadDatasetFields ?? true;
  const viewportWidth = options.viewportWidth;
  const [globalFilters, setGlobalFilters] = useState<GlobalFilterValue[]>([]);
  const [linkageFilter, setLinkageFilter] = useState<LinkageFilterState | null>(null);
  const [drillStacks, setDrillStacks] = useState<Record<string, DrillStackEntry[]>>({});
  const [tabActiveKeys, setTabActiveKeys] = useState<Record<string, string>>({});

  const dashboardId = dashboard?.id;
  const layoutConfig = dashboard?.layoutConfig;
  const layoutFingerprint = useMemo(
    () => buildLayoutInteractionFingerprint(layoutConfig),
    [layoutConfig],
  );
  const searchParamsKey = searchParams.toString();
  const prevDashboardIdRef = useRef<string | undefined>();
  const prevSearchParamsKeyRef = useRef('');
  const prevLayoutFpRef = useRef<string | null>(null);
  const prevTabKeysRef = useRef<string>('');
  const prevViewportWidthRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (dashboardId) return;
    setGlobalFilters([]);
    setTabActiveKeys({});
    if (enableInteraction) {
      setLinkageFilter(null);
      setDrillStacks({});
    }
    prevDashboardIdRef.current = undefined;
    prevSearchParamsKeyRef.current = '';
    prevLayoutFpRef.current = null;
    prevTabKeysRef.current = '';
    prevViewportWidthRef.current = undefined;
  }, [dashboardId, enableInteraction]);

  useEffect(() => {
    if (!enableInteraction || viewportWidth == null) return;
    const prev = prevViewportWidthRef.current;
    if (prev != null && prev !== viewportWidth) {
      setLinkageFilter(null);
      setDrillStacks({});
    }
    prevViewportWidthRef.current = viewportWidth;
  }, [viewportWidth, enableInteraction]);

  useEffect(() => {
    if (!enableInteraction || !layoutConfig) return;
    const tabKey = JSON.stringify(tabActiveKeys);
    if (prevTabKeysRef.current && prevTabKeysRef.current !== tabKey) {
      setLinkageFilter(null);
      setDrillStacks({});
    }
    prevTabKeysRef.current = tabKey;
  }, [tabActiveKeys, enableInteraction, layoutConfig]);

  useEffect(() => {
    if (!dashboard || !dashboardId || !layoutConfig) return;

    const isNewDashboard = prevDashboardIdRef.current !== dashboardId;
    prevDashboardIdRef.current = dashboardId;

    const isSearchParamsChange =
      !isNewDashboard && prevSearchParamsKeyRef.current !== searchParamsKey;
    prevSearchParamsKeyRef.current = searchParamsKey;

    const layoutChanged =
      !isNewDashboard &&
      !isSearchParamsChange &&
      prevLayoutFpRef.current != null &&
      prevLayoutFpRef.current !== layoutFingerprint;
    if (layoutFingerprint != null) {
      prevLayoutFpRef.current = layoutFingerprint;
    }

    const tabKeys = defaultTabActiveKeys(layoutConfig);
    const defaults = buildAllLayoutFilterDefaults(layoutConfig);
    const fromUrl = globalFiltersFromSearchParams(layoutConfig, searchParams);

    if (isNewDashboard) {
      setGlobalFilters(mergeGlobalFiltersWithParams(defaults, fromUrl));
      setTabActiveKeys(tabKeys);
      if (enableInteraction) {
        setLinkageFilter(null);
        setDrillStacks({});
      }
      return;
    }

    if (isSearchParamsChange) {
      setGlobalFilters((prev) => mergeGlobalFiltersWithParams(prev, fromUrl));
      return;
    }

    setGlobalFilters((prev) => reconcileFiltersWithDefaults(defaults, prev));
    setTabActiveKeys((prev) => {
      const merged = { ...tabKeys, ...prev };
      for (const key of Object.keys(merged)) {
        if (!(key in tabKeys)) {
          delete merged[key];
        }
      }
      return merged;
    });
    if (layoutChanged && enableInteraction) {
      setLinkageFilter(null);
      setDrillStacks({});
    }
  }, [dashboardId, layoutFingerprint, searchParamsKey, enableInteraction, layoutConfig]);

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
    const queryScope = {
      tabActiveKeys,
      ...(viewportWidth != null ? { viewportWidth } : {}),
    };
    const scopedChartIds = resolveScopedChartIds(dashboard.layoutConfig, dashboard.charts, queryScope);
    const body = buildDashboardQueryBody(
      dashboard.layoutConfig,
      dashboard.charts,
      globalFilters,
      enableInteraction ? linkageFilter : null,
      enableInteraction ? drillStacks : {},
      undefined,
      datasetFieldsByDatasetId,
      queryScope,
    );
    const visibleBody = withVisibleWidgetIds(
      body,
      dashboard.layoutConfig,
      dashboard.charts,
      tabActiveKeys,
      queryScope,
    );
    return {
      ...visibleBody,
      tabActiveKeys,
      ...(viewportWidth != null ? { viewportWidth } : {}),
      chartFilters: filterChartFiltersByScope(visibleBody.chartFilters, scopedChartIds),
      chartConfigOverrides: filterRecordByChartIds(visibleBody.chartConfigOverrides, scopedChartIds),
    };
  }, [
    dashboard,
    globalFilters,
    linkageFilter,
    drillStacks,
    tabActiveKeys,
    viewportWidth,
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
