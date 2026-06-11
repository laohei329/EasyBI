/** 登录守卫与权限路由（与 App.tsx 路由表配合）。 */
import { Spin } from 'antd';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import NoPermissionCard from '../components/NoPermissionCard';
import { canManageAnyResource, hasPermission, useAuthStore } from '../stores/useAuthStore';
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
  permission: string;
  resourceLabel: string;
  children: React.ReactNode;
}) {
  const user = useAuthStore((s) => s.user);
  if (!hasPermission(user, permission)) {
    return (
      <NoPermissionCard
        resourceLabel={resourceLabel}
        backTo={defaultHomePath(user)}
        backLabel="返回首页"
      />
    );
  }
  return <>{children}</>;
}

export function ResourceManageRoute({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user);
  if (!canManageAnyResource(user)) {
    return (
      <NoPermissionCard
        resourceLabel="资源分类"
        backTo={defaultHomePath(user)}
        backLabel="返回首页"
      />
    );
  }
  return <>{children}</>;
}

export function DefaultHomeRedirect() {
  const user = useAuthStore((s) => s.user);
  return <Navigate to={defaultHomePath(user)} replace />;
}

export function RedirectEditToDesign() {
  const { id } = useParams<{ id: string }>();
  return <Navigate to={`/dashboards/${id}/design`} replace />;
}
