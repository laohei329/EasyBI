/**
 * 仪表盘查看器：react-grid-layout 只读渲染 + 批量查询（筛选器/联动驱动，对齐帆软）。
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, Spin, Typography } from 'antd';
import { useEffect, useRef } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { PERMISSIONS } from '../../constants/permissions';
import { useAuthStore, useCanManage } from '../../stores/useAuthStore';
import { fetchDashboard } from '../../api/dashboard';
import { invalidateDashboardQueries, queryKeys } from '../../api/queryKeys';
import QueryErrorAlert from '../../components/query/QueryErrorAlert';
import { queryDashboard } from '../../api/query';
import DashboardGrid from '../../components/dashboard/DashboardGrid';
import { applyGlobalFilterChange } from '../../utils/globalFilterState';
import { clearCascadeDescendantFilters } from '../../utils/filterCascade';
import { handleChartSliceClick } from '../../utils/chartInteraction';
import { parseThemeConfig, themeToCssVars } from '../../utils/dashboardTheme';
import { useDashboardWebSocket } from '../../hooks/useDashboardWebSocket';
import { useDashboardRuntime, useGridWidth } from '../../hooks/useDashboardRuntime';
import { preloadDashboardChartPlugins } from '../../plugins/charts/registry';

export default function DashboardViewerPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { id } = useParams<{ id: string }>();
  const user = useAuthStore((s) => s.user);
  const canManage = useCanManage(PERMISSIONS.DASHBOARD_MANAGE);
  const containerRef = useRef<HTMLDivElement>(null);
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
  } = useDashboardRuntime(dashboard, searchParams, { enableInteraction: true });

  const gridWidth = useGridWidth(containerRef, [dashboard]);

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
    error: queryErr,
  } = useQuery({
    queryKey: queryKeys.dashboardQuery(id!, queryBodyKey),
    queryFn: () => queryDashboard(id!, queryBody),
    enabled: !!id && !!dashboard,
    staleTime: 0,
  });

  const theme = parseThemeConfig(dashboard?.themeConfig as Record<string, unknown> | undefined);
  const queryMap = queryMapFromResults(queryResults);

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
    setGlobalFilters((prev) =>
      prev.map((f) => ({ ...f, value: '', valueTo: '', values: undefined })),
    );
  };

  return (
    <div ref={containerRef} data-testid="dashboard-viewer">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <Typography.Title level={4} style={{ margin: 0 }}>
          {dashboard.name}
        </Typography.Title>
        {canManage ? (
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
            <Button
              type="primary"
              size="small"
              onClick={() => id && navigate(`/dashboards/${id}/design`)}
            >
              设计
            </Button>
          </div>
        ) : (
          hasActiveFilters && (
            <Button size="small" onClick={resetFilters}>
              重置筛选
            </Button>
          )
        )}
      </div>
      {queryError && <QueryErrorAlert error={queryErr} />}
      {queryPending && queryResults.length === 0 && (
        <div style={{ marginBottom: 8, textAlign: 'center' }}>
          <Spin size="small" />{' '}
          <Typography.Text type="secondary" style={{ marginLeft: 8 }}>
            正在加载图表数据…
          </Typography.Text>
        </div>
      )}
      {linkageFilter && (
        <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>
          联动筛选：{linkageFilter.fieldName} = {linkageFilter.value}
        </Typography.Text>
      )}
      {dashboard.description && (
        <Typography.Paragraph type="secondary">{dashboard.description}</Typography.Paragraph>
      )}
      <div
        style={{
          ...themeToCssVars(theme),
          background: theme.canvasBackground ?? '#fafafa',
          padding: 8,
          borderRadius: 8,
        }}
      >
        <DashboardGrid
          layout={dashboard.layoutConfig}
          themeConfig={theme}
          charts={dashboard.charts}
          queryMap={queryMap}
          queryPending={queryPending}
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
              drillStacks,
              setDrillStack: (cid, stack) =>
                setDrillStacks((prev) => ({ ...prev, [cid]: stack })),
              setLinkageFilter,
              clearLinkage: () => setLinkageFilter(null),
            });
          }}
          onClearLinkage={() => setLinkageFilter(null)}
        />
      </div>
    </div>
  );
}
