/**
 * 公开发布仪表盘查看（无需登录；requireAuth 时需先登录）。
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Spin, Typography } from 'antd';
import axios from 'axios';
import { useRef } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { fetchPublicDashboard, queryPublicDashboard } from '../../api/publicDashboard';
import { invalidatePublicDashboardQueries, queryKeys } from '../../api/queryKeys';
import QueryErrorAlert from '../../components/query/QueryErrorAlert';
import DashboardGrid from '../../components/dashboard/DashboardGrid';
import { useAuthStore } from '../../stores/useAuthStore';
import { applyGlobalFilterChange } from '../../utils/globalFilterState';
import { clearCascadeDescendantFilters } from '../../utils/filterCascade';
import { parseThemeConfig, themeToCssVars } from '../../utils/dashboardTheme';
import { useDashboardWebSocket } from '../../hooks/useDashboardWebSocket';
import { useDashboardRuntime, useGridWidth } from '../../hooks/useDashboardRuntime';

function httpStatus(error: unknown): number | undefined {
  if (axios.isAxiosError(error)) {
    return error.response?.status;
  }
  return undefined;
}

export default function PublicDashboardPage() {
  const { publishToken } = useParams<{ publishToken: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const containerRef = useRef<HTMLDivElement>(null);

  const { data: dashboard, isLoading, isError, error } = useQuery({
    queryKey: queryKeys.publicDashboard(publishToken!),
    queryFn: () => fetchPublicDashboard(publishToken!),
    enabled: !!publishToken,
    retry: (count, err) => httpStatus(err) !== 401 && count < 2,
  });

  const {
    globalFilters,
    setGlobalFilters,
    tabActiveKeys,
    setTabActiveKeys,
    queryBody,
    queryBodyKey,
    queryMapFromResults,
  } = useDashboardRuntime(dashboard, searchParams, { enableInteraction: false });

  const gridWidth = useGridWidth(containerRef, [dashboard]);

  useDashboardWebSocket({
    publishToken,
    dashboardId: dashboard?.id,
    onUpdated: () => {
      if (!publishToken) return;
      invalidatePublicDashboardQueries(queryClient, publishToken);
    },
  });

  const {
    data: queryResults = [],
    isError: queryError,
    error: queryErr,
  } = useQuery({
    queryKey: queryKeys.publicQuery(publishToken!, queryBodyKey),
    queryFn: () => queryPublicDashboard(publishToken!, queryBody),
    enabled: !!publishToken && !!dashboard,
    staleTime: 0,
    retry: (count, err) => httpStatus(err) !== 401 && count < 2,
  });

  const queryMap = queryMapFromResults(queryResults);
  const theme = parseThemeConfig(dashboard?.themeConfig as Record<string, unknown> | undefined);

  if (isLoading) {
    return <Spin style={{ display: 'block', margin: '48px auto' }} />;
  }

  if (isError || !dashboard) {
    const status = httpStatus(error);
    if (status === 401) {
      const returnPath = `${location.pathname}${location.search}`;
      return (
        <div data-testid="public-require-login" style={{ padding: 24, maxWidth: 480 }}>
          <Typography.Title level={4}>需要登录后查看</Typography.Title>
          <Typography.Paragraph type="secondary">
            该公开链接已开启「需登录访问」。请使用有权限的账号登录后继续。
          </Typography.Paragraph>
          <Button
            type="primary"
            data-testid="public-login-btn"
            onClick={() =>
              navigate('/login', { state: { from: { pathname: returnPath } } })
            }
          >
            去登录
          </Button>
        </div>
      );
    }
    if (status === 410) {
      return (
        <Typography.Text type="danger" style={{ padding: 24, display: 'block' }}>
          公开链接已过期，请联系管理员重新发布。
        </Typography.Text>
      );
    }
    return (
      <div style={{ padding: 24 }}>
        <QueryErrorAlert error={error} variant="page" />
      </div>
    );
  }

  return (
    <div ref={containerRef} data-testid="public-dashboard" style={{ padding: 16, ...themeToCssVars(theme) }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          {dashboard.name}
        </Typography.Title>
        {dashboard.publishRequireAuth && !isAuthenticated && (
          <Link to="/login" state={{ from: { pathname: location.pathname } }}>
            登录
          </Link>
        )}
      </div>
      {queryError && <QueryErrorAlert error={queryErr} />}
      <DashboardGrid
        layout={dashboard.layoutConfig}
        themeConfig={theme}
        charts={dashboard.charts}
        queryMap={queryMap}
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
      />
    </div>
  );
}
