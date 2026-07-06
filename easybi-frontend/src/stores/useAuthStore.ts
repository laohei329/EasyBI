/**
 * 认证状态：Cookie 会话 + 用户信息 localStorage 缓存（不含 Token）。
 */
import { create } from 'zustand';
import {
  refresh as refreshApi,
  logoutApi,
  fetchSession,
  login as loginApi,
  changePassword as changePasswordApi,
} from '../api/auth';
import { userStorage } from '../api/request';
import type { AuthSessionResponse } from '../types/api';
import { parsePermissions, isPermission, type Permission } from '../constants/permissions';

export type AuthUser = Pick<AuthSessionResponse, 'username' | 'displayName' | 'roles'> & {
  permissions: Permission[];
};

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  mustChangePassword: boolean;
  login: (username: string, password: string) => Promise<string[]>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  applyLogin: (data: AuthSessionResponse) => void;
  logout: () => void;
  hydrate: () => Promise<void>;
  tryRefresh: () => Promise<boolean>;
  /** 从 /auth/session 拉取最新角色/权限（服务端 DB 实时解析）。 */
  syncSession: () => Promise<void>;
  /** 403 等场景强制刷新权限，忽略 TTL。 */
  forceSyncSession: () => Promise<void>;
}

function userFromSession(data: AuthSessionResponse): AuthUser {
  return {
    username: data.username,
    displayName: data.displayName,
    roles: data.roles,
    permissions: parsePermissions(data.permissions),
  };
}

function permissionsSignature(perms: Permission[]): string {
  return [...perms].sort().join('\0');
}

function applyLoginData(
  set: (partial: Partial<AuthState>) => void,
  data: AuthSessionResponse,
  previousUser: AuthUser | null = null,
) {
  const user = userFromSession(data);
  const permsChanged =
    previousUser != null
    && permissionsSignature(previousUser.permissions) !== permissionsSignature(user.permissions);
  userStorage.set(user);
  lastSyncSessionAt = Date.now();
  set({
    isAuthenticated: true,
    user,
    mustChangePassword: data.mustChangePassword === true,
  });
  if (permsChanged) {
    void import('../api/queryClientHolder').then(({ getBoundQueryClient }) => {
      void import('../api/queryKeys').then(({ invalidateQueriesForSessionPermissionChange }) => {
        const client = getBoundQueryClient();
        if (client) invalidateQueriesForSessionPermissionChange(client);
      });
    });
  }
}

let hydratePromise: Promise<void> | null = null;
let syncSessionPromise: Promise<void> | null = null;
let lastSyncSessionAt = 0;

/** 路由切换时 syncSession 的最小间隔（毫秒）。 */
export const SYNC_SESSION_TTL_MS = 60_000;

function clearSessionQueries() {
  void Promise.all([
    import('../api/queryClientHolder'),
    import('../api/queryKeys'),
  ]).then(([{ getBoundQueryClient }, { clearSessionQueryCache }]) => {
    const client = getBoundQueryClient();
    if (client) clearSessionQueryCache(client);
  });
}

function clearLoggedOut(set: (partial: Partial<AuthState>) => void) {
  userStorage.clear();
  lastSyncSessionAt = 0;
  clearSessionQueries();
  set({ isAuthenticated: false, user: null, mustChangePassword: false });
}

/** 网络异常时返回 null，避免 hydrate/syncSession 因 transient 错误卡死或误登出。 */
async function safeFetchSession(): Promise<AuthSessionResponse | null> {
  try {
    return await fetchSession();
  } catch {
    return null;
  }
}

/** 测试用：重置 syncSession 节流时钟。 */
export function resetSyncSessionThrottleForTest() {
  lastSyncSessionAt = 0;
  syncSessionPromise = null;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  mustChangePassword: false,

  applyLogin: (data) => applyLoginData(set, data),

  login: async (username, password) => {
    clearSessionQueries();
    const data = await loginApi(username, password);
    applyLoginData(set, data, null);
    return data.warnings ?? [];
  },

  changePassword: async (currentPassword, newPassword) => {
    const data = await changePasswordApi(currentPassword, newPassword);
    applyLoginData(set, data, get().user);
  },

  logout: () => {
    void logoutApi();
    clearLoggedOut(set);
  },

  hydrate: async () => {
    if (hydratePromise) return hydratePromise;
    hydratePromise = (async () => {
      const session = await safeFetchSession();
      if (session) {
        applyLoginData(set, session, get().user);
        return;
      }
      const refreshed = await get().tryRefresh();
      if (refreshed) return;
      clearLoggedOut(set);
    })().finally(() => {
      hydratePromise = null;
    });
    return hydratePromise;
  },

  tryRefresh: async () => {
    try {
      const data = await refreshApi();
      if (!data) return false;
      applyLoginData(set, data, get().user);
      return true;
    } catch {
      return false;
    }
  },

  syncSession: async () => {
    if (!get().isAuthenticated) return;
    const now = Date.now();
    if (now - lastSyncSessionAt < SYNC_SESSION_TTL_MS) return;
    await runSyncSession(get, set);
  },

  forceSyncSession: async () => {
    if (!get().isAuthenticated) return;
    lastSyncSessionAt = 0;
    await runSyncSession(get, set);
  },
}));

async function runSyncSession(
  get: () => AuthState,
  set: (partial: Partial<AuthState>) => void,
) {
  if (syncSessionPromise) return syncSessionPromise;
  syncSessionPromise = (async () => {
    const previousUser = get().user;
    const session = await safeFetchSession();
    if (session) {
      applyLoginData(set, session, previousUser);
      return;
    }
    const refreshed = await get().tryRefresh();
    if (!refreshed && get().isAuthenticated) {
      clearLoggedOut(set);
    }
  })().finally(() => {
    syncSessionPromise = null;
  });
  return syncSessionPromise;
}

/** 是否具备指定权限（与后端 PermissionChecker 对齐，含 manage→view 隐含）。 */
export function hasPermission(user: AuthUser | null, permission: Permission): boolean {
  const permissions = user?.permissions;
  if (!permissions?.length) return false;
  if (permissions.includes(permission)) return true;
  const colon = permission.indexOf(':');
  if (colon > 0 && permission.endsWith(':view')) {
    const managePerm = `${permission.slice(0, colon)}:manage`;
    if (isPermission(managePerm) && permissions.includes(managePerm)) {
      return true;
    }
  }
  return false;
}

/** 当前用户是否具备 manage 权限（列表页按钮显隐）。 */
export function useCanManage(permission: Permission): boolean {
  const user = useAuthStore((s) => s.user);
  return hasPermission(user, permission);
}
