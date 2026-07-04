import { beforeEach, describe, expect, it, vi, afterEach } from 'vitest';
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
import { SYNC_SESSION_TTL_MS, resetSyncSessionThrottleForTest, useAuthStore } from './useAuthStore';

const session = {
  tokenType: 'Bearer',
  expiresInSeconds: 3600,
  username: 'admin',
  displayName: 'Admin',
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

  it('clears session when refresh returns empty', async () => {
    vi.mocked(fetchSession).mockResolvedValue(null);
    vi.mocked(refreshApi).mockResolvedValue(null);
    await useAuthStore.getState().hydrate();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(userStorage.get()).toBeNull();
  });

  it('clears session when refresh fails and no cached user', async () => {
    vi.mocked(fetchSession).mockResolvedValue(null);
    vi.mocked(refreshApi).mockRejectedValue(new Error('401'));
    await useAuthStore.getState().hydrate();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(userStorage.get()).toBeNull();
  });

  it('clears session when refresh fails even with cached user', async () => {
    userStorage.set({
      username: 'cached',
      displayName: 'Cached',
      roles: ['viewer'],
      permissions: ['dashboard:view'],
    });
    vi.mocked(fetchSession).mockResolvedValue(null);
    vi.mocked(refreshApi).mockRejectedValue(new Error('network'));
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

  it('applies response from change-password API', async () => {
    vi.mocked(changePasswordApi).mockResolvedValue({
      ...session,
      mustChangePassword: false,
      permissions: ['dashboard:manage', 'audit:view'],
    });
    await useAuthStore.getState().changePassword('old', 'new-password');
    expect(changePasswordApi).toHaveBeenCalledWith('old', 'new-password');
    expect(fetchSession).not.toHaveBeenCalled();
    expect(useAuthStore.getState().mustChangePassword).toBe(false);
    expect(useAuthStore.getState().user?.permissions).toEqual(['dashboard:manage', 'audit:view']);
  });
});

describe('useAuthStore.syncSession', () => {
  beforeEach(() => {
    storage.clear();
    userStorage.clear();
    resetSyncSessionThrottleForTest();
    useAuthStore.setState({ user: null, isAuthenticated: false, mustChangePassword: false });
    vi.mocked(fetchSession).mockReset();
    vi.mocked(refreshApi).mockReset();
  });

  it('updates permissions from live session', async () => {
    useAuthStore.setState({
      isAuthenticated: true,
      user: {
        username: 'admin',
        displayName: 'Admin',
        roles: ['admin'],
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
        permissions: ['dashboard:view'],
      },
    });
    vi.mocked(fetchSession).mockResolvedValue(null);
    vi.mocked(refreshApi).mockResolvedValue(null);
    await useAuthStore.getState().syncSession();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it('deduplicates concurrent syncSession calls', async () => {
    useAuthStore.setState({
      isAuthenticated: true,
      user: {
        username: 'admin',
        displayName: 'Admin',
        roles: ['admin'],
        permissions: ['dashboard:view'],
      },
    });
    let resolveSession: (value: typeof session | null) => void = () => {};
    vi.mocked(fetchSession).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSession = resolve;
        }),
    );

    const first = useAuthStore.getState().syncSession();
    const second = useAuthStore.getState().syncSession();
    resolveSession({ ...session, permissions: ['dashboard:manage'] });
    await Promise.all([first, second]);
    expect(fetchSession).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().user?.permissions).toEqual(['dashboard:manage']);
  });

  it('syncSession logs out when session empty and refresh fails', async () => {
    userStorage.set({
      username: 'admin',
      displayName: 'Admin',
      roles: ['admin'],
      permissions: ['dashboard:view'],
    });
    useAuthStore.setState({
      isAuthenticated: true,
      user: {
        username: 'admin',
        displayName: 'Admin',
        roles: ['admin'],
        permissions: ['dashboard:view'],
      },
    });
    vi.mocked(fetchSession).mockResolvedValue(null);
    vi.mocked(refreshApi).mockResolvedValue(null);
    await useAuthStore.getState().syncSession();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });
});

describe('useAuthStore.forceSyncSession', () => {
  beforeEach(() => {
    storage.clear();
    resetSyncSessionThrottleForTest();
    useAuthStore.setState({
      isAuthenticated: true,
      user: {
        username: 'admin',
        displayName: 'Admin',
        roles: ['admin'],
        permissions: ['dashboard:view'],
      },
      mustChangePassword: false,
    });
    vi.mocked(fetchSession).mockReset();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('bypasses syncSession TTL', async () => {
    vi.mocked(fetchSession).mockResolvedValue({
      ...session,
      permissions: ['dashboard:view'],
    });
    await useAuthStore.getState().syncSession();
    expect(fetchSession).toHaveBeenCalledTimes(1);

    vi.mocked(fetchSession).mockResolvedValue({
      ...session,
      permissions: ['dashboard:manage'],
    });
    vi.advanceTimersByTime(SYNC_SESSION_TTL_MS - 1);
    await useAuthStore.getState().forceSyncSession();

    expect(fetchSession).toHaveBeenCalledTimes(2);
    expect(useAuthStore.getState().user?.permissions).toEqual(['dashboard:manage']);
  });
});

describe('useAuthStore.syncSession TTL', () => {
  beforeEach(() => {
    storage.clear();
    userStorage.clear();
    resetSyncSessionThrottleForTest();
    useAuthStore.setState({ user: null, isAuthenticated: false, mustChangePassword: false });
    vi.mocked(fetchSession).mockReset();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('skips fetch within TTL after successful sync', async () => {
    useAuthStore.setState({
      isAuthenticated: true,
      user: {
        username: 'admin',
        displayName: 'Admin',
        roles: ['admin'],
        permissions: ['dashboard:view'],
      },
    });
    vi.mocked(fetchSession).mockResolvedValue({
      ...session,
      permissions: ['dashboard:manage'],
    });

    await useAuthStore.getState().syncSession();
    expect(fetchSession).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().user?.permissions).toEqual(['dashboard:manage']);

    vi.mocked(fetchSession).mockClear();
    await useAuthStore.getState().syncSession();
    expect(fetchSession).not.toHaveBeenCalled();

    vi.advanceTimersByTime(SYNC_SESSION_TTL_MS + 1);
    vi.mocked(fetchSession).mockResolvedValue({
      ...session,
      permissions: ['dataset:view'],
    });
    await useAuthStore.getState().syncSession();
    expect(fetchSession).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().user?.permissions).toEqual(['dataset:view']);
  });
});

describe('useAuthStore.hydrate network errors', () => {
  beforeEach(() => {
    storage.clear();
    userStorage.clear();
    useAuthStore.setState({ user: null, isAuthenticated: false, mustChangePassword: false });
    vi.mocked(fetchSession).mockReset();
    vi.mocked(refreshApi).mockReset();
  });

  it('hydrate survives fetchSession network error', async () => {
    vi.mocked(fetchSession).mockRejectedValue(new Error('network'));
    vi.mocked(refreshApi).mockResolvedValue(null);
    await useAuthStore.getState().hydrate();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });
});
