import type { AuthUser } from '../stores/useAuthStore';
import { listAppNavigationPaths } from './navigationPaths';

/** 登录后默认首页：按侧栏首个可访问路由；无任何权限时返回 null。 */
export function defaultHomePath(user: AuthUser | null): string | null {
  return listAppNavigationPaths(user)[0] ?? null;
}
