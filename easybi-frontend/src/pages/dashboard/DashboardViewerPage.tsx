/**
 * 仪表盘查看器：react-grid-layout 只读渲染 + 批量查询（筛选器/联动驱动，对齐帆软）。
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, Spin, Typography } from 'antd';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '../../stores/useAuthStore';
import { fetchDashboard, fetchDashboardFieldValues } from '../../api/dashboard';
import { invalidateDashboardQueries, queryKeys } from '../../api/queryKeys';
import QueryErrorAlert from '../../components/query/QueryErrorAlert';
import { queryDashboard } from '../../api/query';
import DashboardCanvas from '../../components/dashboard/DashboardCanvas';
import { applyGlobalFilterChange } from '../../utils/globalFilterState';
import { clearCascadeDescendantFilters, resetAllGlobalFilters } from '../../utils/filterCascade';
import { handleChartSliceClick } from '../../utils/chartInteraction';
import { parseThemeConfig, themeToCssVars } from '../../utils/dashboardTheme';
import { useDashboardWebSocket } from '../../hooks/useDashboardWebSocket';
import { useDashboardRuntime, useDashboardGridWidth } from '../../hooks/useDashboardRuntime';
import { preloadDashboardChartPlugins } from '../../plugins/charts/registry';
import { resolveViewerLayout, viewerGridCentered } from '../../utils/dashboardLayoutUtils';
import type { FieldValuesOptions } from '../../api/dataset';
import type { FilterFieldValuesLoader } from '../../utils/filterFieldValues';

export default function DashboardViewerPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { id } = useParams<{ id: string }>();
  const user = useAuthStore((s) => s.user);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [searchParams] = useSearchParams();

  const {
    data: dashboard,
    isLoading,
    isError: dashboardError,
    error: dashboardErr,
  } = useQuery({
    queryKey: queryKeys.dashboard(id!),
    queryFn: () => fetchDashboard(id!),
    enabled: !!id,
  });

  const [viewportWidth, setViewportWidth] = useState(
    () => (typeof window !== 'undefined' ? window.innerWidth : 1200),
  );
  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const {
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
  } = useDashboardRuntime(dashboard, searchParams, {
    enableInteraction: true,
    viewportWidth,
  });

  const viewerLayout = useMemo(
    () => (dashboard ? resolveViewerLayout(dashboard.layoutConfig, viewportWidth) : undefined),
    [dashboard, viewportWidth],
  );
  const { gridWidth, containerWidth } = useDashboardGridWidth(
    canvasRef,
    [dashboard, viewerLayout],
    { layout: viewerLayout ?? dashboard?.layoutConfig, mode: 'view' },
  );
  const centerGrid = viewerGridCentered(
    containerWidth,
    gridWidth,
    viewerLayout ?? dashboard?.layoutConfig,
  );

  const fieldValuesScopeKey = useMemo(
    () => JSON.stringify({ tab: tabActiveKeys, vw: viewportWidth }),
    [tabActiveKeys, viewportWidth],
  );

  const fieldValuesLoader = useMemo<FilterFieldValuesLoader | undefined>(() => {
    if (!id) return undefined;
    const scope = { tabActiveKeys, viewportWidth };
    return async (datasetId, fieldName, parentField, cascade) => {
      const options: FieldValuesOptions = {};
      if (parentField) options.parentField = parentField;
      if (cascade?.cascadeField) {
        options.cascadeField = cascade.cascadeField;
        if (cascade.cascadeValues?.length) {
          options.cascadeValues = cascade.cascadeValues;
        } else if (cascade.cascadeValue) {
          options.cascadeValue = cascade.cascadeValue;
        }
      }
      return fetchDashboardFieldValues(id, datasetId, fieldName, options, scope);
    };
  }, [id, tabActiveKeys, viewportWidth]);

  const fieldValuesQueryKeyPrefix = useMemo(
    () => (id ? queryKeys.dashboardFieldValues(id, fieldValuesScopeKey) : undefined),
    [id, fieldValuesScopeKey],
  );

  useEffect(() => {
    if (!dashboard?.charts?.length) return;
    void preloadDashboardChartPlugins(dashboard.charts);
  }, [dashboard?.charts]);

  useDashboardWebSocket({
    dashboardId: id,
    authenticated: true,
    currentUsername: user?.username,
    onUpdated: () => {
      if (!id) return;
      invalidateDashboardQueries(queryClient, id);
    },
  });

  const {
    data: queryResults = [],
    isError: queryError,
    isPending: queryPending,
    isFetching: queryFetching,
    error: queryErr,
  } = useQuery({
    queryKey: queryKeys.dashboardQuery(id!, queryBodyKey),
    queryFn: () => queryDashboard(id!, queryBody),
    enabled: !!id && !!dashboard,
    staleTime: 0,
  });

  const theme = parseThemeConfig(dashboard?.themeConfig as Record<string, unknown> | undefined);
  const queryMap = queryMapFromResults(queryResults);
  const queryDataLoading = (queryPending || queryFetching) && queryResults.length === 0;
  const canvasQueryPending = queryPending || queryFetching;

  if (!id) {
    return (
      <Card title="加载失败">
        <Typography.Text type="danger">无效的仪表盘地址</Typography.Text>
      </Card>
    );
  }

  if (dashboardError) {
    return <QueryErrorAlert error={dashboardErr} variant="page" />;
  }

  if (isLoading || !dashboard) {
    return <Card loading title="加载仪表盘" />;
  }

  const hasActiveFilters = globalFilters.some(
    (f) => f.value?.trim() || f.valueTo?.trim() || (f.values?.length ?? 0) > 0,
  );
  const resetFilters = () => {
    setGlobalFilters((prev) => resetAllGlobalFilters(dashboard.layoutConfig, prev));
  };

  return (
    <div data-testid="dashboard-viewer">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <Typography.Title level={4} style={{ margin: 0 }}>
          {dashboard.name}
        </Typography.Title>
        <div style={{ display: 'flex', gap: 8 }}>
          {hasActiveFilters && (
            <Button size="small" onClick={resetFilters}>
              重置筛选
            </Button>
          )}
          {(linkageFilter || Object.keys(drillStacks).some((k) => drillStacks[k]?.length)) && (
            <Button
              size="small"
              onClick={() => {
                setLinkageFilter(null);
                setDrillStacks({});
              }}
            >
              清除联动/下钻
            </Button>
          )}
          {dashboard?.canEdit && (
            <Button
              type="primary"
              size="small"
              onClick={() => id && navigate(`/dashboards/${id}/design`)}
            >
              设计
            </Button>
          )}
        </div>
      </div>
      {queryError && <QueryErrorAlert error={queryErr} />}
      {queryDataLoading ? (
        <div style={{ marginBottom: 8, textAlign: 'center' }}>
          <Spin size="small" />{' '}
          <Typography.Text type="secondary" style={{ marginLeft: 8 }}>
            正在加载图表数据…
          </Typography.Text>
        </div>
      ) : null}
      {linkageFilter && (
        <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>
          联动筛选：{linkageFilter.fieldName} = {linkageFilter.value}
        </Typography.Text>
      )}
      {dashboard.description && (
        <Typography.Paragraph type="secondary">{dashboard.description}</Typography.Paragraph>
      )}
      <div
        ref={canvasRef}
        style={{
          ...themeToCssVars(theme),
          background: theme.canvasBackground ?? '#fafafa',
          padding: 8,
          borderRadius: 8,
        }}
      >
        <div style={centerGrid ? { width: gridWidth, maxWidth: '100%', margin: '0 auto' } : undefined}>
        <DashboardCanvas
          layout={viewerLayout ?? dashboard.layoutConfig}
          themeConfig={theme}
          charts={dashboard.charts}
          queryMap={queryMap}
          queryPending={canvasQueryPending}
          width={gridWidth}
          editable={false}
          globalFilters={globalFilters}
          linkageHighlight={linkageFilter?.sourceChartId ?? null}
          tabActiveKeys={tabActiveKeys}
          onTabChange={(tabWidgetId, tabKey) =>
            setTabActiveKeys((prev) => ({ ...prev, [tabWidgetId]: tabKey }))
          }
          onFilterChange={(widgetId, fieldName, value, valueTo, values) => {
            setGlobalFilters((prev) => {
              let next = applyGlobalFilterChange(prev, widgetId, fieldName, value, valueTo, values);
              next = clearCascadeDescendantFilters(dashboard.layoutConfig, widgetId, next);
              return next;
            });
          }}
          drillStacks={drillStacks}
          onDrillPop={(chartId, depth) =>
            setDrillStacks((prev) => ({
              ...prev,
              [chartId]: (prev[chartId] ?? []).slice(0, depth),
            }))
          }
          onDrillClear={(chartId) =>
            setDrillStacks((prev) => {
              const next = { ...prev };
              delete next[chartId];
              return next;
            })
          }
          onChartSliceClick={(chartId, fieldName, value) => {
            const chart = dashboard.charts.find((c) => c.id === chartId);
            if (!chart) return;
            handleChartSliceClick(chart, fieldName, value, {
              navigate,
              setDrillStack: (cid, stackOrUpdater) =>
                setDrillStacks((prev) => {
                  const current = prev[cid] ?? [];
                  const next =
                    typeof stackOrUpdater === 'function'
                      ? stackOrUpdater(current)
                      : stackOrUpdater;
                  return { ...prev, [cid]: next };
                }),
              setLinkageFilter,
              clearLinkage: () => setLinkageFilter(null),
            });
          }}
          onClearLinkage={() => setLinkageFilter(null)}
          fieldValuesLoader={fieldValuesLoader}
          fieldValuesQueryKeyPrefix={fieldValuesQueryKeyPrefix}
          filterQueryScope={{ tabActiveKeys, viewportWidth }}
        />
        </div>
      </div>
    </div>
  );
}
