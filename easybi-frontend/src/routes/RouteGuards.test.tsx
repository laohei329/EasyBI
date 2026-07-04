import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import axios from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PERMISSIONS } from '../constants/permissions';
import { DashboardDesignerRoute, PermissionRoute } from './RouteGuards';
import { resetSyncSessionThrottleForTest, useAuthStore } from '../stores/useAuthStore';

vi.mock('../api/auth', () => ({
  fetchSession: vi.fn(),
  refresh: vi.fn(),
  login: vi.fn(),
  logoutApi: vi.fn(),
  changePassword: vi.fn(),
}));

vi.mock('../utils/defaultHomePath', () => ({
  defaultHomePath: () => '/dashboards',
}));

vi.mock('../api/dashboard', () => ({
  fetchDashboard: vi.fn(),
}));

import { fetchDashboard } from '../api/dashboard';
import { fetchSession } from '../api/auth';

describe('PermissionRoute', () => {
  it('renders children when user has permission', () => {
    useAuthStore.setState({
      isAuthenticated: true,
      user: {
        username: 'u',
        displayName: 'U',
        roles: ['viewer'],
        permissions: [PERMISSIONS.DASHBOARD_VIEW],
      },
      mustChangePassword: false,
    });

    render(
      <MemoryRouter>
        <PermissionRoute permission={PERMISSIONS.DASHBOARD_VIEW} resourceLabel="仪表盘">
          <div>allowed</div>
        </PermissionRoute>
      </MemoryRouter>,
    );

    expect(screen.getByText('allowed')).toBeTruthy();
  });

  it('shows no-permission card when missing permission', () => {
    useAuthStore.setState({
      isAuthenticated: true,
      user: {
        username: 'u',
        displayName: 'U',
        roles: ['viewer'],
        permissions: [],
      },
      mustChangePassword: false,
    });

    render(
      <MemoryRouter>
        <PermissionRoute permission={PERMISSIONS.DASHBOARD_MANAGE} resourceLabel="仪表盘设计">
          <div>secret</div>
        </PermissionRoute>
      </MemoryRouter>,
    );

    expect(screen.queryByText('secret')).toBeNull();
    expect(screen.getByText(/仪表盘设计/)).toBeTruthy();
  });
});

describe('ProtectedRoute', () => {
  it('redirects unauthenticated users to login', async () => {
    useAuthStore.setState({
      isAuthenticated: false,
      user: null,
      mustChangePassword: false,
    });

    const { ProtectedRoute } = await import('./RouteGuards');

    render(
      <MemoryRouter initialEntries={['/datasets']}>
        <Routes>
          <Route path="/login" element={<div>login-page</div>} />
          <Route
            path="/datasets"
            element={
              <ProtectedRoute>
                <div>datasets</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('login-page')).toBeTruthy();
  });
});

describe('DashboardDesignerRoute', () => {
  beforeEach(() => {
    vi.mocked(fetchDashboard).mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it('redirects viewer without canEdit to dashboard view', async () => {
    vi.mocked(fetchDashboard).mockResolvedValue({
      id: 'dash-1',
      name: 'Demo',
      version: 1,
      layoutConfig: { widgets: [] },
      charts: [],
      canEdit: false,
      canResourceManage: false,
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/dashboards/dash-1/design']}>
          <Routes>
            <Route path="/dashboards/:id" element={<div>viewer-page</div>} />
            <Route
              path="/dashboards/:id/design"
              element={
                <DashboardDesignerRoute>
                  <div>designer</div>
                </DashboardDesignerRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('viewer-page')).toBeTruthy();
    });
    expect(screen.queryByText('designer')).toBeNull();
  });

  it('renders designer when canEdit is true', async () => {
    vi.mocked(fetchDashboard).mockResolvedValue({
      id: 'dash-1',
      name: 'Demo',
      version: 1,
      layoutConfig: { widgets: [] },
      charts: [],
      canEdit: true,
      canResourceManage: true,
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/dashboards/dash-1/design']}>
          <Routes>
            <Route
              path="/dashboards/:id/design"
              element={
                <DashboardDesignerRoute>
                  <div>designer</div>
                </DashboardDesignerRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('designer')).toBeTruthy();
    });
  });

  it('shows no-permission card on 403', async () => {
    vi.mocked(fetchDashboard).mockRejectedValue(
      new axios.AxiosError('Forbidden', '403', undefined, undefined, {
        status: 403,
        data: {},
        statusText: 'Forbidden',
        headers: {},
        config: {} as never,
      }),
    );

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/dashboards/dash-1/design']}>
          <Routes>
            <Route
              path="/dashboards/:id/design"
              element={
                <DashboardDesignerRoute>
                  <div>designer</div>
                </DashboardDesignerRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/仪表盘设计器/)).toBeTruthy();
    });
    expect(screen.queryByText('designer')).toBeNull();
  });
});

describe('PermissionRoute admin sync', () => {
  beforeEach(() => {
    vi.mocked(fetchSession).mockReset();
    resetSyncSessionThrottleForTest();
  });

  it('refreshes session before rendering admin child', async () => {
    vi.mocked(fetchSession).mockResolvedValue({
      tokenType: 'Bearer',
      expiresInSeconds: 3600,
      username: 'admin',
      displayName: 'Admin',
      roles: ['admin'],
      permissions: [PERMISSIONS.USER_MANAGE],
    });
    useAuthStore.setState({
      isAuthenticated: true,
      user: {
        username: 'admin',
        displayName: 'Admin',
        roles: ['admin'],
        permissions: [PERMISSIONS.DASHBOARD_VIEW],
      },
      mustChangePassword: false,
    });

    render(
      <MemoryRouter initialEntries={['/admin/users']}>
        <PermissionRoute permission={PERMISSIONS.USER_MANAGE} resourceLabel="用户管理">
          <div>admin-page</div>
        </PermissionRoute>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(fetchSession).toHaveBeenCalled();
      expect(screen.getByText('admin-page')).toBeTruthy();
    });
    expect(useAuthStore.getState().user?.permissions).toContain(PERMISSIONS.USER_MANAGE);
  });
});
