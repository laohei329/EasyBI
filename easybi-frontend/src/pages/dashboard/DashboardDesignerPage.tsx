/**
 * Phase 2 仪表盘设计器：拖拽布局 + 配置面板 + 实时预览。
 */
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { Card, Layout, message } from 'antd';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useBlocker, useNavigate, useParams } from 'react-router-dom';
import { fetchDashboard, saveDashboard } from '../../api/dashboard';
import { axiosErrorMessage, isAxiosConflictError } from '../../api/request';
import { invalidateDashboardQueries, queryKeys } from '../../api/queryKeys';
import { fetchDatasets } from '../../api/dataset';
import { queryDashboard } from '../../api/query';
import { normalizeDashboardForSave } from '../../utils/configMigration';
import { confirmDirtyLeave } from '../../utils/confirmDirtyLeave';
import {
  collectDashboardValidationIssues,
  formatDashboardValidationIssues,
} from '../../utils/validateDashboard';
import { syncLayoutWidgets } from './dashboardLayout';
import {
  buildDesignerDashboardQuery,
  chartsDraftSnapshot,
  applyDesignerQueryScope,
  mergeConfigIncompleteQueryResults,
} from '../../utils/designerChartDraft';
import { flushDesignerChartFormToStore } from './designer/designerChartFormFlush';
import QueryErrorAlert from '../../components/query/QueryErrorAlert';
import DashboardGrid from '../../components/dashboard/DashboardGrid';
import { useDatasetFieldsMap } from '../../hooks/useDatasetFieldsMap';
import { useDesignerInteractionActions, useDesignerInteractionState, useDesignerLayoutState, useDesignerSessionActions, useDesignerWidgetActions } from '../../hooks/useDesignerSelectors';
import { useAuthStore } from '../../stores/useAuthStore';
import { useDashboardStore } from '../../stores/useDashboardStore';
import type { ChartQueryResult } from '../../types/chart';
import type { DashboardWidget } from '../../types/dashboard';
import { themeToCssVars } from '../../utils/dashboardTheme';
import { handleChartSliceClick } from '../../utils/chartInteraction';
import { dashboardUpdateMessage, useDashboardWebSocket } from '../../hooks/useDashboardWebSocket';
import ComponentPanel from './designer/ComponentPanel';
import DesignerChartPreviewDrawer from './designer/DesignerChartPreviewDrawer';
import DesignerConfigPanel from './designer/DesignerConfigPanel';
import DesignerToolbar from './designer/DesignerToolbar';
import { resolveChart, resolveConfigPanelView } from './designer/designerConfigPanelUtils';
import ResizablePanel from '../../components/ResizablePanel';
import { preloadDesignerChartPlugins } from '../../plugins/charts/registry';

const { Sider, Content } = Layout;

const CONFIG_PANEL_WIDTH_KEY = 'easybi-designer-config-width';
const DEFAULT_CONFIG_PANEL_WIDTH = 360;

function readConfigPanelWidth(): number {
  const saved = localStorage.getItem(CONFIG_PANEL_WIDTH_KEY);
  const n = saved ? Number(saved) : DEFAULT_CONFIG_PANEL_WIDTH;
  return Number.isFinite(n) ? Math.min(560, Math.max(280, n)) : DEFAULT_CONFIG_PANEL_WIDTH;
}

export default function DashboardDesignerPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const containerRef = useRef<HTMLDivElement>(null);
  const [gridWidth, setGridWidth] = useState(900);
  const [configPanelWidth, setConfigPanelWidth] = useState(readConfigPanelWidth);
  const [previewDismissed, setPreviewDismissed] = useState(false);
  const prevPreviewChartKeyRef = useRef<string | null>(null);
  const [categoryId, setCategoryId] = useState<string | undefined>();

  const { switchDashboard, loadDashboard, discardSliceCache, reset, markClean, setVersion } =
    useDesignerSessionActions();
  const { layoutConfig, charts, selectedWidgetId, dirty, version } = useDesignerLayoutState();
  const {
    applyGridLayouts,
    commitGridLayouts,
    selectWidget,
    openWidgetConfig,
    addChart,
    addFilterWidget,
    addTextWidget,
    addImageWidget,
    addDividerWidget,
    addWebWidget,
    addTabWidget,
    setTabActiveKey,
  } = useDesignerWidgetActions();
  const {
    globalFilters,
    linkageFilter,
    linkageHighlight,
    drillStacks,
    tabActiveKeys,
    themeConfig,
  } = useDesignerInteractionState();
  const {
    setGlobalFilter,
    setLinkageFilter,
    clearLinkage,
    setDrillStack,
    popDrillStack,
    clearDrillStack,
  } = useDesignerInteractionActions();
  const navigate = useNavigate();

  const leaveConfirmOpenRef = useRef(false);

  const navigationBlocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && currentLocation.pathname !== nextLocation.pathname,
  );

  const handleLayoutCommit = (widgets: DashboardWidget[]) => {
    commitGridLayouts(widgets);
  };

  useEffect(() => {
    void preloadDesignerChartPlugins();
  }, []);

  const { data: dashboard, isLoading, isError, error } = useQuery({
    queryKey: queryKeys.dashboard(id!),
    queryFn: () => fetchDashboard(id!),
    enabled: !!id,
  });

  useDashboardWebSocket({
    dashboardId: id,
    authenticated: true,
    currentUsername: user?.username,
    onUpdated: (event) => {
      message.info(dashboardUpdateMessage(event));
      if (!useDashboardStore.getState().dirty && id) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard(id) });
      }
    },
  });

  const { data: datasets = [] } = useQuery({
    queryKey: queryKeys.datasets(),
    queryFn: fetchDatasets,
  });

  const datasetOptions = useMemo(
    () => datasets.map((d) => ({ value: d.id, label: `${d.name} (${d.datasetType})` })),
    [datasets],
  );

  const defaultDatasetId = datasets[0]?.id ?? '';

  const datasetIds = useMemo(
    () => charts.map((c) => c.datasetId).filter((id): id is string => !!id),
    [charts],
  );
  const datasetFieldsByDatasetId = useDatasetFieldsMap(datasetIds);

  const chartsDraftKey = useMemo(() => chartsDraftSnapshot(charts), [charts]);
  const [debouncedDraftKey, setDebouncedDraftKey] = useState(chartsDraftKey);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedDraftKey(chartsDraftKey), 400);
    return () => window.clearTimeout(t);
  }, [chartsDraftKey]);

  const queryBody = useMemo(() => {
    const body = buildDesignerDashboardQuery(
      layoutConfig,
      charts,
      globalFilters,
      linkageFilter,
      drillStacks,
      datasetFieldsByDatasetId,
    );
    return applyDesignerQueryScope(body, layoutConfig, charts, tabActiveKeys);
  }, [layoutConfig, charts, globalFilters, linkageFilter, drillStacks, tabActiveKeys, datasetFieldsByDatasetId]);
  const filterQueryKey = JSON.stringify({
    widgetIds: queryBody.widgetIds,
    runtimeFilters: queryBody.runtimeFilters,
    chartFilters: queryBody.chartFilters,
    chartConfigOverrides: queryBody.chartConfigOverrides,
    draftCharts: queryBody.draftCharts,
    drillStacks,
  });

  const { data: batchQuery = [], isFetching: batchFetching } = useQuery({
    queryKey: queryKeys.designerBatch(id!, debouncedDraftKey, filterQueryKey),
    queryFn: () => {
      flushDesignerChartFormToStore();
      const state = useDashboardStore.getState();
      const body = applyDesignerQueryScope(
        buildDesignerDashboardQuery(
          state.layoutConfig,
          state.charts,
          state.globalFilters,
          state.linkageFilter,
          state.drillStacks,
          datasetFieldsByDatasetId,
        ),
        state.layoutConfig,
        state.charts,
        state.tabActiveKeys,
      );
      return queryDashboard(id!, body).then((results) =>
        mergeConfigIncompleteQueryResults(state.charts, results),
      );
    },
    enabled: !!id && charts.length > 0,
    staleTime: 0,
    placeholderData: keepPreviousData,
  });

  const queryMap = useMemo(() => {
    const m = new Map<string, ChartQueryResult>();
    batchQuery.forEach((r) => m.set(r.chartId, r));
    return m;
  }, [batchQuery]);

  const configWidgetId = useDashboardStore((s) => s.configWidgetId);

  const previewChart = useMemo(() => {
    const panelView = resolveConfigPanelView(configWidgetId, layoutConfig.widgets, charts);
    if (panelView.kind !== 'chart') return undefined;
    const resolved = resolveChart(configWidgetId, layoutConfig.widgets, charts);
    if (!resolved) return undefined;
    return charts.find((c) => c.id === resolved.id) ?? resolved;
  }, [configWidgetId, layoutConfig.widgets, charts]);

  const previewDrawerOpen = !!previewChart && !previewDismissed;

  useEffect(() => {
    const chartKey = previewChart && configWidgetId ? `${configWidgetId}:${previewChart.id}` : null;
    if (!configWidgetId) {
      setPreviewDismissed(true);
      prevPreviewChartKeyRef.current = null;
      return;
    }
    if (chartKey && chartKey !== prevPreviewChartKeyRef.current) {
      setPreviewDismissed(false);
      prevPreviewChartKeyRef.current = chartKey;
    }
  }, [configWidgetId, previewChart]);
  const previewExportBody = useMemo(
    () =>
      buildDesignerDashboardQuery(
        layoutConfig,
        charts,
        globalFilters,
        linkageFilter,
        drillStacks,
        datasetFieldsByDatasetId,
      ),
    [layoutConfig, charts, globalFilters, linkageFilter, drillStacks, datasetFieldsByDatasetId],
  );

  useEffect(() => {
    if (!dashboard) return;
    const state = useDashboardStore.getState();
    if (state.dashboardId !== dashboard.id) {
      switchDashboard(dashboard);
      return;
    }
    if (state.dirty) return;
    if (state.version !== dashboard.version) {
      loadDashboard(dashboard);
    }
  }, [dashboard, switchDashboard, loadDashboard]);

  useEffect(() => () => reset(), [reset]);

  useEffect(() => {
    if (navigationBlocker.state !== 'blocked' || leaveConfirmOpenRef.current) return;
    leaveConfirmOpenRef.current = true;
    void confirmDirtyLeave().then((ok) => {
      leaveConfirmOpenRef.current = false;
      if (ok) navigationBlocker.proceed?.();
      else navigationBlocker.reset?.();
    });
  }, [navigationBlocker]);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  useEffect(() => {
    if (isLoading || !dashboard) return;
    const el = containerRef.current;
    if (!el) return;
    const update = () => setGridWidth(Math.max(320, el.clientWidth - 16));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isLoading, dashboard]);

  useEffect(() => {
    if (dashboard) {
      setCategoryId(dashboard.categoryId ?? undefined);
    }
  }, [dashboard?.id, dashboard?.categoryId]);

  const saveMutation = useMutation({
    mutationFn: () => {
      const state = useDashboardStore.getState();
      return saveDashboard(id!, {
        version: state.version,
        name: state.name,
        description: state.description,
        categoryId: categoryId ?? null,
        layoutConfig: syncLayoutWidgets(state.layoutConfig, state.charts),
        themeConfig: state.themeConfig,
        charts: state.charts,
      });
    },
    onSuccess: (res) => {
      message.success('保存成功');
      setVersion(res.version);
      const state = useDashboardStore.getState();
      const normalized = normalizeDashboardForSave({
        version: res.version,
        name: state.name,
        description: state.description,
        layoutConfig: syncLayoutWidgets(state.layoutConfig, state.charts),
        themeConfig: state.themeConfig,
        charts: state.charts,
      });
      useDashboardStore.setState({
        layoutConfig: normalized.layoutConfig,
        charts: normalized.charts,
      });
      markClean();
      if (id) discardSliceCache(id);
      if (id) invalidateDashboardQueries(queryClient, id);
    },
    onError: (e: unknown) => {
      if (isAxiosConflictError(e)) {
        message.warning('保存冲突，请刷新页面后重试');
      } else {
        message.error(axiosErrorMessage(e));
      }
    },
  });

  const handleSave = () => {
    flushDesignerChartFormToStore();
    const state = useDashboardStore.getState();
    const issues = collectDashboardValidationIssues(
      state.charts,
      syncLayoutWidgets(state.layoutConfig, state.charts),
    );
    if (issues.length) {
      message.error(`配置不完整，无法保存：${formatDashboardValidationIssues(issues)}`);
      return;
    }
    saveMutation.mutate();
  };

  if (!id) return <Card>无效 ID</Card>;
  if (isError) return <QueryErrorAlert error={error} variant="page" title="设计器加载失败" />;
  if (isLoading || !dashboard) return <Card loading title="加载设计器" />;

  const canvasBg = themeConfig.canvasBackground ?? '#fafafa';

  return (
    <div style={{ ...themeToCssVars(themeConfig) }}>
      <DesignerToolbar
        dashboardId={id}
        saving={saveMutation.isPending}
        onSave={handleSave}
        categoryId={categoryId}
        onCategoryChange={setCategoryId}
        chartPreviewAvailable={!!previewChart}
        chartPreviewOpen={previewDrawerOpen}
        onToggleChartPreview={() => setPreviewDismissed((v) => !v)}
      />
      <div style={{ position: 'relative' }}>
      <Layout style={{ minHeight: 560, background: canvasBg }}>
        <Sider width={160} theme="light" style={{ padding: 8 }}>
          <ComponentPanel
            defaultDatasetId={defaultDatasetId}
            onAddChart={addChart}
            onAddFilter={(cfg) => addFilterWidget(cfg)}
            onAddText={(cfg) => addTextWidget(cfg)}
            onAddImage={() => addImageWidget()}
            onAddDivider={() => addDividerWidget()}
            onAddWeb={() => addWebWidget()}
            onAddTab={() =>
              addTabWidget([
                { key: 'tab1', label: '页签一', widgetIds: [] },
                { key: 'tab2', label: '页签二', widgetIds: [] },
              ])
            }
          />
        </Sider>
        <Content ref={containerRef} style={{ padding: 8, minWidth: 0 }}>
          <DashboardGrid
            layout={layoutConfig}
            themeConfig={themeConfig}
            charts={charts}
            queryMap={queryMap}
            queryPending={batchFetching}
            width={gridWidth}
            editable
            selectedWidgetId={selectedWidgetId}
            globalFilters={globalFilters}
            linkageHighlight={linkageHighlight}
            onSelectWidget={selectWidget}
            onOpenWidgetConfig={openWidgetConfig}
            tabActiveKeys={tabActiveKeys}
            onTabChange={setTabActiveKey}
            onFilterChange={(widgetId, field, value, valueTo, values) =>
              setGlobalFilter(widgetId, field, value, valueTo, values)
            }
            onLayoutChange={(widgets) => applyGridLayouts(widgets)}
            onLayoutCommit={handleLayoutCommit}
            drillStacks={drillStacks}
            onDrillPop={(chartId, depth) => popDrillStack(chartId, depth)}
            onDrillClear={(chartId) => clearDrillStack(chartId)}
            onChartSliceClick={(chartId, fieldName, value) => {
              const chart = charts.find((c) => c.id === chartId);
              if (!chart) return;
              handleChartSliceClick(chart, fieldName, value, {
                navigate,
                drillStacks,
                setDrillStack,
                setLinkageFilter,
                clearLinkage,
              });
            }}
            onClearLinkage={() => clearLinkage()}
          />
        </Content>
        <ResizablePanel
          width={configPanelWidth}
          onWidthChange={(w) => {
            setConfigPanelWidth(w);
            localStorage.setItem(CONFIG_PANEL_WIDTH_KEY, String(w));
          }}
          style={{ borderLeft: '1px solid #f0f0f0', background: '#fff' }}
        >
          <DesignerConfigPanel
            datasetOptions={datasetOptions}
            queryMap={queryMap}
            batchLoading={batchFetching}
            previewDrawerOpen={previewDrawerOpen}
            onOpenPreview={() => setPreviewDismissed(false)}
          />
        </ResizablePanel>
      </Layout>
      <DesignerChartPreviewDrawer
        chart={previewChart}
        open={previewDrawerOpen}
        onClose={() => setPreviewDismissed(true)}
        previewData={previewChart ? queryMap.get(previewChart.id) : undefined}
        batchLoading={batchFetching}
        drillStack={previewChart ? drillStacks[previewChart.id] ?? [] : []}
        exportQueryBody={previewExportBody}
        onDrillPop={(chartId, depth) => popDrillStack(chartId, depth)}
        onDrillClear={(chartId) => clearDrillStack(chartId)}
        onChartSliceClick={(chartId, fieldName, value) => {
          const chart = charts.find((c) => c.id === chartId);
          if (!chart) return;
          handleChartSliceClick(chart, fieldName, value, {
            navigate,
            drillStacks,
            setDrillStack,
            setLinkageFilter,
            clearLinkage,
          });
        }}
      />
      </div>
    </div>
  );
}
