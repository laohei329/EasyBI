/**
 * Phase 2 仪表盘设计器：拖拽布局 + 配置面板 + 实时预览。
 */
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { Card, Layout, message } from 'antd';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useBlocker, Navigate, useNavigate, useParams } from 'react-router-dom';
import { fetchDashboard, saveDashboard, checkPublishReadiness } from '../../api/dashboard';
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
import {
  formatPublishReadinessIssues,
} from '../../utils/validatePublishReadiness';
import { defaultTabPanes, syncLayoutWidgets } from './dashboardLayout';
import {
  buildDesignerDashboardQuery,
  chartsDraftSnapshot,
  applyDesignerQueryScope,
  mergeConfigIncompleteQueryResults,
} from '../../utils/designerChartDraft';
import { flushDesignerChartFormToStore } from './designer/designerChartFormFlush';
import QueryErrorAlert from '../../components/query/QueryErrorAlert';
import DashboardCanvas from '../../components/dashboard/DashboardCanvas';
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
import { useLayoutAutoPatch } from '../../hooks/useLayoutAutoPatch';
import { useDesignerKeyboard } from '../../hooks/useDesignerKeyboard';
import { handleDesignerComponentDrop } from './designer/designerComponentDrop';
import type { ComponentDropPayload } from '../../utils/dashboardLayoutUtils';
import type { GridPlacement } from '../../utils/dashboardLayoutUtils';
import { computeRowHeightRatio } from '../../utils/dashboardLayoutUtils';
import { useDashboardGridWidth } from '../../hooks/useDashboardRuntime';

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
  const [configPanelWidth, setConfigPanelWidth] = useState(readConfigPanelWidth);
  const [previewDismissed, setPreviewDismissed] = useState(false);
  const prevPreviewChartKeyRef = useRef<string | null>(null);

  const { switchDashboard, loadDashboard, discardSliceCache, reset, markClean, setVersion } =
    useDesignerSessionActions();
  const {
    layoutConfig,
    charts,
    selectedWidgetId,
    selectedWidgetIds,
    layoutMode,
    snapEnabled,
    dirty,
  } = useDesignerLayoutState();
  const {
    applyGridLayouts,
    commitGridLayouts,
    selectWidgetWithModifier,
    openWidgetConfig,
    addChart,
    addFilterWidget,
    addTextWidget,
    addImageWidget,
    addDividerWidget,
    addWebWidget,
    addTabWidget,
    updateTabPaneLayout,
    commitTabPaneLayout,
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

  const { data: dashboard, isLoading, isError, error } = useQuery({
    queryKey: queryKeys.dashboard(id!),
    queryFn: () => fetchDashboard(id!),
    enabled: !!id,
  });

  const canEdit = dashboard?.canEdit === true;
  const editDenied = !!dashboard && !dashboard.canEdit;

  useEffect(() => {
    if (!isLoading && editDenied) {
      message.warning('无权编辑此仪表盘');
    }
  }, [isLoading, editDenied]);

  const { onLayoutCommitted } = useLayoutAutoPatch(id, canEdit);
  useDesignerKeyboard(canEdit);

  const handleLayoutCommit = (widgets: DashboardWidget[]) => {
    commitGridLayouts(widgets);
    onLayoutCommitted(widgets);
  };

  const handleTabPaneLayoutCommit = (tabWidgetId: string, tabKey: string, widgets: DashboardWidget[]) => {
    commitTabPaneLayout(tabWidgetId, tabKey, widgets);
    onLayoutCommitted(widgets);
  };

  const handleComponentDrop = (payload: ComponentDropPayload, placement: GridPlacement) => {
    handleDesignerComponentDrop(
      {
        addChart,
        addFilterWidget,
        addTextWidget,
        addImageWidget,
        addDividerWidget,
        addWebWidget,
        addTabWidget,
      },
      payload,
      placement,
      defaultDatasetId,
    );
  };

  useEffect(() => {
    void preloadDesignerChartPlugins();
  }, []);

  useDashboardWebSocket({
    dashboardId: id,
    authenticated: true,
    currentUsername: user?.username,
    onUpdated: (event) => {
      const state = useDashboardStore.getState();
      if (
        event.trigger === 'patchLayout' &&
        event.actorUsername &&
        event.actorUsername !== user?.username &&
        state.dirty
      ) {
        useDashboardStore.setState({
          remoteLayoutConflict: {
            message: `${event.actorUsername} 已更新布局（v${event.version ?? '?'}），本地未保存修改可能冲突`,
          },
        });
        message.warning('他人已更新布局，请注意保存冲突');
        return;
      }
      message.info(dashboardUpdateMessage(event));
      if (!state.dirty && id) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard(id) });
      }
    },
  });

  const { data: datasets = [] } = useQuery({
    queryKey: queryKeys.datasets(),
    queryFn: fetchDatasets,
    enabled: canEdit,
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
  const datasetFieldsByDatasetId = useDatasetFieldsMap(datasetIds, canEdit);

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
    enabled: !!id && charts.length > 0 && canEdit,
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

  const { gridWidth } = useDashboardGridWidth(containerRef, [isLoading, dashboard], { mode: 'design' });

  const saveMutation = useMutation({
    mutationFn: () => {
      const state = useDashboardStore.getState();
      const syncedLayout = syncLayoutWidgets(state.layoutConfig, state.charts);
      return saveDashboard(id!, {
        version: state.version,
        name: state.name,
        description: state.description,
        layoutConfig: {
          ...syncedLayout,
          grid: {
            ...syncedLayout.grid,
            designWidth: gridWidth,
            rowHeightRatio: computeRowHeightRatio(gridWidth, syncedLayout),
          },
        },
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

  const [publishCheckPending, setPublishCheckPending] = useState(false);

  const handleSave = async () => {
    if (!dashboard?.canEdit) {
      message.error('当前账号无编辑权限');
      return;
    }
    flushDesignerChartFormToStore();
    const state = useDashboardStore.getState();
    const syncedLayout = syncLayoutWidgets(state.layoutConfig, state.charts);
    const issues = collectDashboardValidationIssues(state.charts, syncedLayout);
    if (issues.length) {
      message.error(`配置不完整，无法保存：${formatDashboardValidationIssues(issues)}`);
      return;
    }
    if (dashboard?.published && dashboard.publishRequireAuth === false) {
      setPublishCheckPending(true);
      try {
        const readiness = await checkPublishReadiness(id!, {
          requireAuth: false,
          charts: state.charts,
        });
        if (readiness.issues.length) {
          message.error(
            `已匿名发布，当前配置不满足公开约束：${formatPublishReadinessIssues(readiness.issues)}`,
          );
          return;
        }
      } catch (e: unknown) {
        message.error(axiosErrorMessage(e));
        return;
      } finally {
        setPublishCheckPending(false);
      }
    }
    saveMutation.mutate();
  };

  if (!id) return <Card>无效 ID</Card>;
  if (isError) return <QueryErrorAlert error={error} variant="page" title="设计器加载失败" />;
  if (isLoading || !dashboard) return <Card loading title="加载设计器" />;
  if (editDenied) {
    return <Navigate to={`/dashboards/${id}`} replace />;
  }

  const canvasBg = themeConfig.canvasBackground ?? '#fafafa';

  return (
    <div style={{ ...themeToCssVars(themeConfig) }}>
      <DesignerToolbar
        dashboardId={id}
        saving={saveMutation.isPending || publishCheckPending}
        onSave={handleSave}
        showVersionHistory={!!dashboard.canResourceManage}
        chartPreviewAvailable={!!previewChart}
        chartPreviewOpen={previewDrawerOpen}
        onToggleChartPreview={() => setPreviewDismissed((v) => !v)}
        canvasGridWidth={gridWidth}
      />
      <div style={{ position: 'relative' }}>
      <Layout style={{ minHeight: 560, background: canvasBg }}>
        <Sider width={160} theme="light" style={{ padding: 8 }}>
          <ComponentPanel
            defaultDatasetId={defaultDatasetId}
            canEdit={canEdit}
            onAddChart={addChart}
            onAddFilter={(cfg) => addFilterWidget(cfg)}
            onAddText={(cfg) => addTextWidget(cfg)}
            onAddImage={() => addImageWidget()}
            onAddDivider={() => addDividerWidget()}
            onAddWeb={() => addWebWidget()}
            onAddTab={() => addTabWidget(defaultTabPanes())}
          />
        </Sider>
        <Content ref={containerRef} style={{ padding: 8, minWidth: 0 }}>
          <DashboardCanvas
            layout={layoutConfig}
            themeConfig={themeConfig}
            charts={charts}
            queryMap={queryMap}
            queryPending={batchFetching}
            width={gridWidth}
            editable={canEdit}
            layoutMode={layoutMode}
            selectedWidgetId={selectedWidgetId}
            selectedWidgetIds={selectedWidgetIds}
            snapEnabled={snapEnabled}
            showGridLines={layoutConfig.grid?.showGridLines}
            globalFilters={globalFilters}
            linkageHighlight={linkageHighlight}
            onSelectWidget={(widgetId, opts) =>
              selectWidgetWithModifier(widgetId, !!opts?.additive)
            }
            onOpenWidgetConfig={openWidgetConfig}
            onComponentDrop={handleComponentDrop}
            tabActiveKeys={tabActiveKeys}
            onTabChange={setTabActiveKey}
            onTabPaneLayoutChange={updateTabPaneLayout}
            onTabPaneLayoutCommit={handleTabPaneLayoutCommit}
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
            canEdit={canEdit}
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
