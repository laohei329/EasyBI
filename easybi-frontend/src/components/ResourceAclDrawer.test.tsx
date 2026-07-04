import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ResourceAclDrawer from './ResourceAclDrawer';

vi.mock('../api/permission', () => ({
  fetchAclSubjects: vi.fn(),
  listResourcePermissions: vi.fn(),
  grantResourcePermission: vi.fn(),
  revokeResourcePermission: vi.fn(),
}));

import {
  fetchAclSubjects,
  listResourcePermissions,
} from '../api/permission';

function stubMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe('ResourceAclDrawer', () => {
  beforeEach(() => {
    stubMatchMedia();
    vi.mocked(fetchAclSubjects).mockReset();
    vi.mocked(listResourcePermissions).mockReset();
    vi.mocked(fetchAclSubjects).mockResolvedValue({ users: [], roles: [] });
    vi.mocked(listResourcePermissions).mockResolvedValue([]);
  });

  it('does not fetch ACL APIs when resourceCanResourceManage is false', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <ResourceAclDrawer
          open
          onClose={() => {}}
          resourceType="dashboard"
          resourceId="d1"
          resourceCanResourceManage={false}
        />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(listResourcePermissions).not.toHaveBeenCalled();
      expect(fetchAclSubjects).not.toHaveBeenCalled();
    });
    expect(screen.queryByText(/访问控制/)).toBeNull();
  });

  it('fetches permissions and subjects with resource context when allowed', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <ResourceAclDrawer
          open
          onClose={() => {}}
          resourceType="dashboard"
          resourceId="d1"
          resourceLabel="Demo"
          resourceCanResourceManage
        />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(listResourcePermissions).toHaveBeenCalledWith('dashboard', 'd1');
      expect(fetchAclSubjects).toHaveBeenCalledWith('dashboard', 'd1');
    });
    expect(screen.getByText(/访问控制 — Demo/)).toBeTruthy();
  });
});
