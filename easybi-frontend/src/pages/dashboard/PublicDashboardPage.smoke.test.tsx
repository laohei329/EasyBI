import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import axios from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi, beforeEach, beforeAll, afterEach } from 'vitest';

beforeAll(() => {
  class RO {
    observe() {}
    disconnect() {}
    unobserve() {}
  }
  vi.stubGlobal('ResizeObserver', RO);
});
import PublicDashboardPage from './PublicDashboardPage';
import type { DashboardDetail } from '../../types/dashboard';

vi.mock('../../api/publicDashboard', () => ({
  fetchPublicDashboard: vi.fn(),
  fetchPublicFieldValues: vi.fn().mockResolvedValue({
    values: [{ value: '华东' }, { value: '华北' }],
  }),
  queryPublicDashboard: vi.fn().mockResolvedValue([]),
}));

vi.mock('../../hooks/useDashboardWebSocket', () => ({
  useDashboardWebSocket: vi.fn(),
}));

vi.mock('../../stores/useAuthStore', () => ({
  useAuthStore: (selector: (s: { isAuthenticated: boolean }) => unknown) =>
    selector({ isAuthenticated: mockIsAuthenticated }),
}));

import { fetchPublicDashboard, fetchPublicFieldValues } from '../../api/publicDashboard';

let mockIsAuthenticated = false;

const dashboard: DashboardDetail = {
  id: 'dashboard-sales',
  name: '销售概览',
  version: 1,
  published: true,
  layoutConfig: {
    grid: { cols: 12, rowHeight: 30, margin: [8, 8], compactType: 'vertical' },
    widgets: [
      { id: 'w-bar', type: 'chart', x: 0, y: 0, w: 6, h: 4, refId: 'chart-bar' },
    ],
  },
  charts: [
    {
      id: 'chart-bar',
      widgetId: 'w-bar',
      datasetId: 'dataset-orders',
      chartType: 'bar',
      title: '地区销售额',
      config: { chartType: 'bar', dimensions: [], measures: [] },
    },
  ],
};

function renderPublic(token = 'test-token') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/public/dashboard/${token}`]}>
        <Routes>
          <Route path="/public/dashboard/:publishToken" element={<PublicDashboardPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('PublicDashboardPage smoke', () => {
  beforeEach(() => {
    mockIsAuthenticated = false;
    vi.mocked(fetchPublicDashboard).mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it('shows login prompt when not authenticated', async () => {
    renderPublic();
    await waitFor(() => {
      expect(screen.getByTestId('public-require-login')).toBeTruthy();
    });
    expect(fetchPublicDashboard).not.toHaveBeenCalled();
  });

  it('renders dashboard title after load when authenticated', async () => {
    mockIsAuthenticated = true;
    vi.mocked(fetchPublicDashboard).mockResolvedValue(dashboard);
    renderPublic();
    await waitFor(() => {
      expect(screen.getByText('销售概览')).toBeTruthy();
    });
    expect(screen.getByTestId('public-dashboard')).toBeTruthy();
  });

  it('shows login prompt on 401', async () => {
    mockIsAuthenticated = true;
    vi.mocked(fetchPublicDashboard).mockRejectedValue(
      new axios.AxiosError('Unauthorized', '401', undefined, undefined, {
        status: 401,
        data: {},
        statusText: 'Unauthorized',
        headers: {},
        config: {} as never,
      }),
    );
    renderPublic('auth-token');
    await waitFor(() => {
      expect(screen.getByTestId('public-require-login')).toBeTruthy();
    });
    expect(screen.getByText(/需要登录后查看/)).toBeTruthy();
  });

  it('shows access denied message on 403 with retry', async () => {
    mockIsAuthenticated = true;
    vi.mocked(fetchPublicDashboard).mockRejectedValue(
      new axios.AxiosError('Forbidden', '403', undefined, undefined, {
        status: 403,
        data: {},
        statusText: 'Forbidden',
        headers: {},
        config: {} as never,
      }),
    );
    renderPublic('denied-token');
    await waitFor(() => {
      expect(screen.getByTestId('public-access-denied')).toBeTruthy();
    });
    expect(screen.getByText(/无权限查看/)).toBeTruthy();
    expect(screen.getByTestId('public-retry-btn')).toBeTruthy();
  });

  it('shows expired message on 410', async () => {
    mockIsAuthenticated = true;
    vi.mocked(fetchPublicDashboard).mockRejectedValue(
      new axios.AxiosError('Gone', '410', undefined, undefined, {
        status: 410,
        data: {},
        statusText: 'Gone',
        headers: {},
        config: {} as never,
      }),
    );
    renderPublic('expired-token');
    await waitFor(() => {
      expect(screen.getByText(/公开链接已过期/)).toBeTruthy();
    });
  });

  it('loads public field values for filter widgets when authenticated', async () => {
    mockIsAuthenticated = true;
    const withFilter: DashboardDetail = {
      ...dashboard,
      layoutConfig: {
        ...dashboard.layoutConfig,
        widgets: [
          {
            id: 'w-filter',
            type: 'filter',
            x: 0,
            y: 0,
            w: 4,
            h: 2,
            config: { fieldName: 'region', filterType: 'select', datasetId: 'dataset-orders' },
          },
          ...dashboard.layoutConfig.widgets,
        ],
      },
    };
    vi.mocked(fetchPublicDashboard).mockResolvedValue(withFilter);
    renderPublic('filter-token');
    await waitFor(() => {
      expect(screen.getByText('销售概览')).toBeTruthy();
    });
    await waitFor(() => {
      expect(fetchPublicFieldValues).toHaveBeenCalled();
    });
  });
});
