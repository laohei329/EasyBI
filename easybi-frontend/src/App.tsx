/**
 * 根组件：路由、Ant Design 中文 locale、TanStack Query、登录守卫。
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { bindQueryClient } from './api/queryClientHolder';
import axios from 'axios';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { lazy } from 'react';
import { createBrowserRouter, Outlet, RouterProvider } from 'react-router-dom';
import LazyPage from './components/LazyPage';
import AppLayout from './layouts/AppLayout';
import LoginPage from './pages/login/LoginPage';
import ChangePasswordPage from './pages/login/ChangePasswordPage';
import DashboardListPage from './pages/dashboard/DashboardListPage';
import { PERMISSIONS } from './constants/permissions';
import {
  AuthBootstrap,
  DashboardDesignerRoute,
  DefaultHomeRedirect,
  PermissionRoute,
  ProtectedRoute,
  RedirectEditToDesign,
} from './routes/RouteGuards';

const DataSourcePage = lazy(() => import('./pages/datasource/DataSourcePage'));
const DatasetPage = lazy(() => import('./pages/dataset/DatasetPage'));
const DashboardDesignerPage = lazy(() => import('./pages/dashboard/DashboardDesignerPage'));
const DashboardViewerPage = lazy(() => import('./pages/dashboard/DashboardViewerPage'));
const PublicDashboardPage = lazy(() => import('./pages/dashboard/PublicDashboardPage'));
const UserAdminPage = lazy(() => import('./pages/admin/UserAdminPage'));
const RoleAdminPage = lazy(() => import('./pages/admin/RoleAdminPage'));
const OperationAuditPage = lazy(() => import('./pages/admin/OperationAuditPage'));
const ExportTasksPage = lazy(() => import('./pages/export/ExportTasksPage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        if (axios.isAxiosError(error) && error.response?.status === 401) return false;
        return failureCount < 2;
      },
    },
  },
});

bindQueryClient(queryClient);

function AuthRoot() {
  return (
    <AuthBootstrap>
      <Outlet />
    </AuthBootstrap>
  );
}

/** useBlocker（设计器未保存拦截）依赖 Data Router */
const router = createBrowserRouter([
  {
    element: <AuthRoot />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/change-password', element: <ChangePasswordPage /> },
      {
        path: '/public/dashboard/:publishToken',
        element: (
          <LazyPage>
            <PublicDashboardPage />
          </LazyPage>
        ),
      },
      {
        element: (
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        ),
        children: [
          { index: true, element: <DefaultHomeRedirect /> },
          {
            path: '/datasources',
            element: (
              <PermissionRoute permission={PERMISSIONS.DATASOURCE_VIEW} resourceLabel="数据源">
                <LazyPage>
                  <DataSourcePage />
                </LazyPage>
              </PermissionRoute>
            ),
          },
          {
            path: '/datasets',
            element: (
              <PermissionRoute permission={PERMISSIONS.DATASET_VIEW} resourceLabel="数据集">
                <LazyPage>
                  <DatasetPage />
                </LazyPage>
              </PermissionRoute>
            ),
          },
          {
            path: '/dashboards',
            element: <Outlet />,
            children: [
              {
                index: true,
                element: (
                  <PermissionRoute permission={PERMISSIONS.DASHBOARD_VIEW} resourceLabel="仪表盘">
                    <DashboardListPage />
                  </PermissionRoute>
                ),
              },
              {
                path: ':id',
                element: <Outlet />,
                children: [
                  {
                    path: 'design',
                    element: (
                      <PermissionRoute permission={PERMISSIONS.DASHBOARD_VIEW} resourceLabel="仪表盘设计">
                        <DashboardDesignerRoute>
                          <LazyPage>
                            <DashboardDesignerPage />
                          </LazyPage>
                        </DashboardDesignerRoute>
                      </PermissionRoute>
                    ),
                  },
                  { path: 'edit', element: <RedirectEditToDesign /> },
                  {
                    index: true,
                    element: (
                      <PermissionRoute permission={PERMISSIONS.DASHBOARD_VIEW} resourceLabel="仪表盘">
                        <LazyPage>
                          <DashboardViewerPage />
                        </LazyPage>
                      </PermissionRoute>
                    ),
                  },
                ],
              },
            ],
          },
          {
            path: '/admin/users',
            element: (
              <PermissionRoute permission={PERMISSIONS.USER_MANAGE} resourceLabel="用户管理">
                <LazyPage>
                  <UserAdminPage />
                </LazyPage>
              </PermissionRoute>
            ),
          },
          {
            path: '/admin/roles',
            element: (
              <PermissionRoute permission={PERMISSIONS.ROLE_MANAGE} resourceLabel="角色管理">
                <LazyPage>
                  <RoleAdminPage />
                </LazyPage>
              </PermissionRoute>
            ),
          },
          {
            path: '/admin/audit',
            element: (
              <PermissionRoute permission={PERMISSIONS.AUDIT_VIEW} resourceLabel="操作审计">
                <LazyPage>
                  <OperationAuditPage />
                </LazyPage>
              </PermissionRoute>
            ),
          },
          {
            path: '/export/tasks',
            element: (
              <PermissionRoute permission={PERMISSIONS.DASHBOARD_VIEW} resourceLabel="导出任务">
                <LazyPage>
                  <ExportTasksPage />
                </LazyPage>
              </PermissionRoute>
            ),
          },
          { path: '*', element: <DefaultHomeRedirect /> },
        ],
      },
    ],
  },
], {
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ConfigProvider locale={zhCN}>
        <RouterProvider router={router} />
      </ConfigProvider>
    </QueryClientProvider>
  );
}
