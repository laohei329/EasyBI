/**
 * 公开发布仪表盘查看（持有效链接的登录用户可访问）。
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Spin, Typography } from 'antd';
import axios from 'axios';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { fetchPublicDashboard, fetchPublicFieldValues, queryPublicDashboard } from '../../api/publicDashboard';
import { invalidatePublicDashboardQueries, queryKeys } from '../../api/queryKeys';
import QueryErrorAlert from '../../components/query/QueryErrorAlert';
import DashboardCanvas from '../../components/dashboard/DashboardCanvas';
import { preloadDashboardChartPlugins } from '../../plugins/charts/registry';
import { useAuthStore } from '../../stores/useAuthStore';
import { applyGlobalFilterChange } from '../../utils/globalFilterState';
import { clearCascadeDescendantFilters, resetAllGlobalFilters } from '../../utils/filterCascade';
import { parseThemeConfig, themeToCssVars } from '../../utils/dashboardTheme';
import { useDashboardWebSocket } from '../../hooks/useDashboardWebSocket';
import { useDashboardRuntime, useDashboardGridWidth } from '../../hooks/useDashboardRuntime';
import { resolveViewerLayout, viewerGridCentered } from '../../utils/dashboardLayoutUtils';
import type { FieldValuesOptions } from '../../api/dataset';
import type { FilterFieldValuesLoader } from '../../utils/filterFieldValues';

function httpStatus(error: unknown): number | undefined {
  if (axios.isAxiosError(error)) {
    return error.response?.status;
  }
  return undefined;
}

function PublicLoginPrompt({ onLogin }: { onLogin: () => void }) {
  return (
    <div data-testid="public-require-login" style={{ padding: 24, maxWidth: 480 }}>
      <Typography.Title level={4}>需要登录后查看</Typography.Title>
      <Typography.Paragraph type="secondary">
        公开链接须登录后访问。持有有效链接的账号可查看该仪表盘数据（无需单独授予仪表盘权限）。
      </Typography.Paragraph>
      <Button type="primary" data-testid="public-login-btn" onClick={onLogin}>
        去登录
      </Button>
    </div>
  );
}

function PublicAccessDenied({ onRetry }: { onRetry: () => void }) {
  return (
    <div data-testid="public-access-denied" style={{ padding: 24, maxWidth: 480 }}>
      <Typography.Title level={4}>无权限查看</Typography.Title>
      <Typography.Paragraph type="secondary">
        当前账号无权访问此仪表盘，或发布链接已失效。请确认链接有效后重试。
      </Typography.Paragraph>
      <Button type="primary" data-testid="public-retry-btn" onClick={onRetry}>
        重试
      </Button>
    </div>
  );
}

export default function PublicDashboardPage() {
  const { publishToken } = useParams<{ publishToken: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const canvasRef = useRef<HTMLDivElement>(null);
  const returnPath = `${location.pathname}${location.search}`;
  const goLogin = () => navigate('/login', { state: { from: { pathname: returnPath } } });

  const { data: dashboard, isLoading, isError, error, refetch } = useQuery({
    queryKey: queryKeys.publicDashboard(publishToken!),
    queryFn: () => fetchPublicDashboard(publishToken!),
    enabled: !!publishToken && isAuthenticated,
    retry: (count, err) => {
      const status = httpStatus(err);
      if (status != null && status < 500) return false;
      return count < 2;
    },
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
    tabActiveKeys,
    setTabActiveKeys,
    queryBody,
    queryBodyKey,
    queryMapFromResults,
  } = useDashboardRuntime(dashboard, searchParams, {
    enableInteraction: false,
    loadDatasetFields: false,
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

  const fieldValuesLoader = useMemo<FilterFieldValuesLoader | undefined>(() => {
    if (!publishToken) return undefined;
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
      return fetchPublicFieldValues(publishToken, datasetId, fieldName, options, scope);
    };
  }, [publishToken, tabActiveKeys, viewportWidth]);

  const fieldValuesQueryKeyPrefix = useMemo(
    () =>
      publishToken
        ? ([
            ...queryKeys.publicFieldValues(publishToken),
            JSON.stringify({ tab: tabActiveKeys, vw: viewportWidth }),
          ] as const)
        : undefined,
    [publishToken, tabActiveKeys, viewportWidth],
  );

  useEffect(() => {
    if (!dashboard?.charts?.length) return;
    void preloadDashboardChartPlugins(dashboard.charts);
  }, [dashboard?.charts]);

  useDashboardWebSocket({
    publishToken,
    dashboardId: dashboard?.id,
    enabled: isAuthenticated && !!publishToken,
    onUpdated: () => {
      if (!publishToken) return;
      invalidatePublicDashboardQueries(queryClient, publishToken);
    },
  });

  const {
    data: queryResults = [],
    isError: queryError,
    isPending: queryPending,
    isFetching: queryFetching,
    error: queryErr,
  } = useQuery({
    queryKey: queryKeys.publicQuery(publishToken!, queryBodyKey),
    queryFn: () => queryPublicDashboard(publishToken!, queryBody),
    enabled: !!publishToken && !!dashboard && isAuthenticated,
    staleTime: 0,
    retry: (count, err) => {
      const status = httpStatus(err);
      if (status != null && status < 500) return false;
      return count < 2;
    },
  });

  const queryMap = queryMapFromResults(queryResults);
  const queryDataLoading = (queryPending || queryFetching) && queryResults.length === 0;
  const canvasQueryPending = queryPending || queryFetching;
  const theme = parseThemeConfig(dashboard?.themeConfig as Record<string, unknown> | undefined);
  const queryStatus = queryError ? httpStatus(queryErr) : undefined;

  const retryPublicAccess = () => {
    if (publishToken) {
      invalidatePublicDashboardQueries(queryClient, publishToken);
    }
    void refetch();
  };

  if (!isAuthenticated) {
    return <PublicLoginPrompt onLogin={goLogin} />;
  }

  if (isLoading) {
    return <Spin style={{ display: 'block', margin: '48px auto' }} />;
  }

  if (isError || !dashboard) {
    const status = httpStatus(error);
    if (status === 401) {
      return <PublicLoginPrompt onLogin={goLogin} />;
    }
    if (status === 410) {
      return (
        <Typography.Text type="danger" style={{ padding: 24, display: 'block' }}>
          公开链接已过期，请联系管理员重新发布。
        </Typography.Text>
      );
    }
    if (status === 403) {
      return <PublicAccessDenied onRetry={retryPublicAccess} />;
    }
    return (
      <div style={{ padding: 24 }}>
        <QueryErrorAlert error={error} variant="page" />
      </div>
    );
  }

  const hasActiveFilters = globalFilters.some(
    (f) => f.value?.trim() || f.valueTo?.trim() || (f.values?.length ?? 0) > 0,
  );
  const resetFilters = () => {
    setGlobalFilters((prev) => resetAllGlobalFilters(dashboard.layoutConfig, prev));
  };

  return (
    <div data-testid="public-dashboard" style={{ padding: 16, ...themeToCssVars(theme) }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          {dashboard.name}
        </Typography.Title>
        {hasActiveFilters && (
          <Button size="small" onClick={resetFilters}>
            重置筛选
          </Button>
        )}
      </div>
      {queryError && queryStatus === 401 && (
        <div style={{ marginBottom: 8 }}>
          <PublicLoginPrompt onLogin={goLogin} />
        </div>
      )}
      {queryError && queryStatus === 410 && (
        <Typography.Text type="danger" style={{ display: 'block', marginBottom: 8 }}>
          公开链接已过期，请联系管理员重新发布。
        </Typography.Text>
      )}
      {queryError && queryStatus === 403 && (
        <div style={{ marginBottom: 8 }}>
          <PublicAccessDenied onRetry={retryPublicAccess} />
        </div>
      )}
      {queryError && queryStatus !== 401 && queryStatus !== 410 && queryStatus !== 403 && (
        <QueryErrorAlert error={queryErr} />
      )}
      {queryDataLoading && (
        <div style={{ marginBottom: 8, textAlign: 'center' }}>
          <Spin size="small" />{' '}
          <Typography.Text type="secondary" style={{ marginLeft: 8 }}>
            正在加载图表数据…
          </Typography.Text>
        </div>
      )}
      <div ref={canvasRef}>
      <div style={centerGrid ? { width: gridWidth, maxWidth: '100%', margin: '0 auto' } : undefined}>
      <DashboardCanvas
        layout={viewerLayout ?? dashboard.layoutConfig}
        themeConfig={theme}
        charts={dashboard.charts}
        queryMap={queryMap}
        queryPending={canvasQueryPending}
        width={gridWidth}
        globalFilters={globalFilters}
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
        fieldValuesLoader={fieldValuesLoader}
        fieldValuesQueryKeyPrefix={fieldValuesQueryKeyPrefix}
        filterQueryScope={{ tabActiveKeys, viewportWidth }}
      />
      </div>
      </div>
    </div>
  );
}
