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
import { PERMISSIONS } from '../constants/permissions';
import { tenantStorage } from '../api/request';

export type AuthUser = Pick<AuthSessionResponse, 'username' | 'displayName' | 'roles' | 'tenantId'> & {
  permissions: string[];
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
}

function userFromSession(data: AuthSessionResponse): AuthUser {
  return {
    username: data.username,
    displayName: data.displayName,
    roles: data.roles,
    tenantId: data.tenantId ?? 'default',
    permissions: data.permissions ?? [],
  };
}

function applyLoginData(set: (partial: Partial<AuthState>) => void, data: AuthSessionResponse) {
  const user = userFromSession(data);
  userStorage.set(user);
  tenantStorage.set(user.tenantId ?? 'default');
  set({
    isAuthenticated: true,
    user,
    mustChangePassword: data.mustChangePassword === true,
  });
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  mustChangePassword: false,

  applyLogin: (data) => applyLoginData(set, data),

  login: async (username, password) => {
    const data = await loginApi(username, password);
    applyLoginData(set, data);
    return data.warnings ?? [];
  },

  changePassword: async (currentPassword, newPassword) => {
    const data = await changePasswordApi(currentPassword, newPassword);
    applyLoginData(set, data);
  },

  logout: () => {
    void logoutApi();
    userStorage.clear();
    tenantStorage.clear();
    set({ isAuthenticated: false, user: null, mustChangePassword: false });
  },

  hydrate: async () => {
    const session = await fetchSession();
    if (session) {
      applyLoginData(set, session);
      return;
    }
    const refreshed = await get().tryRefresh();
    if (!refreshed) {
      userStorage.clear();
      set({ isAuthenticated: false, user: null, mustChangePassword: false });
    }
  },

  tryRefresh: async () => {
    try {
      const data = await refreshApi();
      applyLoginData(set, data);
      return true;
    } catch {
      get().logout();
      return false;
    }
  },

  syncSession: async () => {
    if (!get().isAuthenticated) return;
    const session = await fetchSession();
    if (session) {
      applyLoginData(set, session);
      return;
    }
    const refreshed = await get().tryRefresh();
    if (!refreshed) {
      get().logout();
    }
  },
}));

/** 是否具备指定权限（与后端 PermissionChecker 对齐，含 manage→view 隐含）。 */
export function hasPermission(user: AuthUser | null, permission: string): boolean {
  const permissions = user?.permissions;
  if (!permissions?.length) return false;
  if (permissions.includes(permission)) return true;
  const colon = permission.indexOf(':');
  if (colon > 0 && permission.endsWith(':view')) {
    return permissions.includes(`${permission.slice(0, colon)}:manage`);
  }
  return false;
}

/** 是否可管理任一资源类型（分类页 / 菜单对齐）。 */
export function canManageAnyResource(user: AuthUser | null): boolean {
  return hasPermission(user, PERMISSIONS.DATASOURCE_MANAGE)
    || hasPermission(user, PERMISSIONS.DATASET_MANAGE)
    || hasPermission(user, PERMISSIONS.DASHBOARD_MANAGE)
    || hasPermission(user, PERMISSIONS.PLATFORM_MANAGE);
}

/** 当前用户是否具备 manage 权限（列表页按钮显隐）。 */
export function useCanManage(permission: string): boolean {
  const user = useAuthStore((s) => s.user);
  return hasPermission(user, permission);
}
