/** 登录守卫与权限路由（与 App.tsx 路由表配合）。 */
import { Spin } from 'antd';
import axios from 'axios';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchDashboard } from '../api/dashboard';
import { queryKeys } from '../api/queryKeys';
import NoPermissionCard from '../components/NoPermissionCard';
import type { Permission } from '../constants/permissions';
import { hasPermission, useAuthStore } from '../stores/useAuthStore';
import { defaultHomePath } from '../utils/defaultHomePath';

export function AuthBootstrap({ children }: { children: React.ReactNode }) {
  const hydrate = useAuthStore((s) => s.hydrate);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    let cancelled = false;
    void (async () => {
      await hydrate();
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrate]);

  if (!ready) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center' }}>
        <Spin size="large" tip="加载中…">
          <div style={{ minHeight: 120, minWidth: 160 }} />
        </Spin>
      </div>
    );
  }
  return <>{children}</>;
}

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const mustChangePassword = useAuthStore((s) => s.mustChangePassword);
  const syncSession = useAuthStore((s) => s.syncSession);
  useEffect(() => {
    if (isAuthenticated && !mustChangePassword) {
      void syncSession();
    }
  }, [location.pathname, isAuthenticated, mustChangePassword, syncSession]);
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  if (mustChangePassword && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }
  return <>{children}</>;
}

export function PermissionRoute({
  permission,
  resourceLabel,
  children,
}: {
  permission: Permission;
  resourceLabel: string;
  children: React.ReactNode;
}) {
  const user = useAuthStore((s) => s.user);
  const location = useLocation();
  const forceSyncSession = useAuthStore((s) => s.forceSyncSession);
  const adminRoute = location.pathname.startsWith('/admin');
  const [synced, setSynced] = useState(!adminRoute);

  useEffect(() => {
    if (!adminRoute) {
      setSynced(true);
      return;
    }
    let cancelled = false;
    setSynced(false);
    void (async () => {
      await forceSyncSession();
      if (!cancelled) setSynced(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [adminRoute, location.pathname, forceSyncSession]);

  if (!synced) {
    return (
      <div style={{ display: 'flex', minHeight: 240, alignItems: 'center', justifyContent: 'center' }}>
        <Spin tip="校验权限…">
          <div style={{ minHeight: 80, minWidth: 120 }} />
        </Spin>
      </div>
    );
  }
  if (!hasPermission(user, permission)) {
    const home = defaultHomePath(user);
    return (
      <NoPermissionCard
        resourceLabel={resourceLabel}
        backTo={home ?? '/login'}
        backLabel={home ? '返回首页' : '返回登录'}
      />
    );
  }
  return <>{children}</>;
}

export function DefaultHomeRedirect() {
  const user = useAuthStore((s) => s.user);
  const home = defaultHomePath(user);
  if (!home) {
    return (
      <NoPermissionCard
        resourceLabel="系统功能"
        backTo="/login"
        backLabel="返回登录"
      />
    );
  }
  return <Navigate to={home} replace />;
}

export function RedirectEditToDesign() {
  const { id } = useParams<{ id: string }>();
  return <Navigate to={`/dashboards/${id}/design`} replace />;
}

/** 设计器路由：全局 dashboard:view 通过后，再按资源 ACL canEdit 拦截只读用户。 */
export function DashboardDesignerRoute({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const { data: dashboard, isLoading, isError, error } = useQuery({
    queryKey: queryKeys.dashboard(id ?? ''),
    queryFn: () => fetchDashboard(id!),
    enabled: !!id,
  });

  if (!id) {
    return <Navigate to="/dashboards" replace />;
  }
  if (isLoading) {
    return (
      <div style={{ display: 'flex', minHeight: 240, alignItems: 'center', justifyContent: 'center' }}>
        <Spin tip="加载设计器权限…">
          <div style={{ minHeight: 80, minWidth: 120 }} />
        </Spin>
      </div>
    );
  }
  if (isError || !dashboard) {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined;
    if (status === 403) {
      return (
        <NoPermissionCard
          resourceLabel="仪表盘设计器"
          backTo={`/dashboards/${id}`}
          backLabel="返回查看"
        />
      );
    }
    return <Navigate to={`/dashboards/${id}`} replace />;
  }
  if (!dashboard.canEdit) {
    return <Navigate to={`/dashboards/${id}`} replace />;
  }
  return <>{children}</>;
}
