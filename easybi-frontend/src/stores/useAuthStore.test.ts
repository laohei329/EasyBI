import { beforeEach, describe, expect, it, vi } from 'vitest';
import { userStorage } from '../api/request';

const storage = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => storage.get(k) ?? null,
  setItem: (k: string, v: string) => {
    storage.set(k, v);
  },
  removeItem: (k: string) => {
    storage.delete(k);
  },
  clear: () => storage.clear(),
});

vi.mock('../api/auth', () => ({
  login: vi.fn(),
  refresh: vi.fn(),
  fetchSession: vi.fn(),
  logoutApi: vi.fn(),
  changePassword: vi.fn(),
}));

import { changePassword as changePasswordApi, fetchSession, refresh as refreshApi } from '../api/auth';
import { useAuthStore } from './useAuthStore';

const session = {
  tokenType: 'Bearer',
  expiresInSeconds: 3600,
  username: 'admin',
  displayName: 'Admin',
  tenantId: 'default',
  roles: ['admin'],
  permissions: ['dashboard:view'],
};

describe('useAuthStore.hydrate', () => {
  beforeEach(() => {
    storage.clear();
    userStorage.clear();
    useAuthStore.setState({ user: null, isAuthenticated: false, mustChangePassword: false });
    vi.mocked(fetchSession).mockReset();
    vi.mocked(refreshApi).mockReset();
  });

  it('restores session from /auth/session', async () => {
    vi.mocked(fetchSession).mockResolvedValue(session);
    await useAuthStore.getState().hydrate();
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().user?.username).toBe('admin');
    expect(refreshApi).not.toHaveBeenCalled();
  });

  it('tries refresh when session is empty', async () => {
    vi.mocked(fetchSession).mockResolvedValue(null);
    vi.mocked(refreshApi).mockResolvedValue(session);
    await useAuthStore.getState().hydrate();
    expect(refreshApi).toHaveBeenCalled();
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it('clears session when refresh fails', async () => {
    vi.mocked(fetchSession).mockResolvedValue(null);
    vi.mocked(refreshApi).mockRejectedValue(new Error('401'));
    await useAuthStore.getState().hydrate();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(userStorage.get()).toBeNull();
  });
});

describe('useAuthStore.changePassword', () => {
  beforeEach(() => {
    storage.clear();
    userStorage.clear();
    useAuthStore.setState({ user: null, isAuthenticated: false, mustChangePassword: true });
    vi.mocked(changePasswordApi).mockReset();
    vi.mocked(fetchSession).mockReset();
  });

  it('applies response then syncs live session', async () => {
    vi.mocked(changePasswordApi).mockResolvedValue({
      ...session,
      mustChangePassword: true,
      permissions: ['dashboard:view'],
    });
    vi.mocked(fetchSession).mockResolvedValue({
      ...session,
      mustChangePassword: false,
      permissions: ['dashboard:manage', 'audit:view'],
    });
    await useAuthStore.getState().changePassword('old', 'new-password');
    expect(changePasswordApi).toHaveBeenCalledWith('old', 'new-password');
    expect(fetchSession).toHaveBeenCalled();
    expect(useAuthStore.getState().mustChangePassword).toBe(false);
    expect(useAuthStore.getState().user?.permissions).toEqual(['dashboard:manage', 'audit:view']);
  });
});

describe('useAuthStore.syncSession', () => {
  beforeEach(() => {
    storage.clear();
    userStorage.clear();
    useAuthStore.setState({ user: null, isAuthenticated: false, mustChangePassword: false });
    vi.mocked(fetchSession).mockReset();
  });

  it('updates permissions from live session', async () => {
    useAuthStore.setState({
      isAuthenticated: true,
      user: {
        username: 'admin',
        displayName: 'Admin',
        roles: ['admin'],
        tenantId: 'default',
        permissions: ['dashboard:view'],
      },
    });
    vi.mocked(fetchSession).mockResolvedValue({
      ...session,
      permissions: ['dashboard:manage', 'audit:view'],
    });
    await useAuthStore.getState().syncSession();
    expect(useAuthStore.getState().user?.permissions).toEqual(['dashboard:manage', 'audit:view']);
  });

  it('logs out when session empty and refresh fails', async () => {
    useAuthStore.setState({
      isAuthenticated: true,
      user: {
        username: 'admin',
        displayName: 'Admin',
        roles: ['admin'],
        tenantId: 'default',
        permissions: ['dashboard:view'],
      },
    });
    vi.mocked(fetchSession).mockResolvedValue(null);
    vi.mocked(refreshApi).mockRejectedValue(new Error('401'));
    await useAuthStore.getState().syncSession();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });
});
