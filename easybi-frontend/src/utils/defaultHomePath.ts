import type { AuthUser } from '../stores/useAuthStore';
import { hasPermission, canManageAnyResource } from '../stores/useAuthStore';
import { PERMISSIONS } from '../constants/permissions';

/** 登录后默认首页：按首个可用 view/manage 权限路由。 */
export function defaultHomePath(user: AuthUser | null): string {
  if (hasPermission(user, PERMISSIONS.DATASOURCE_VIEW)) return '/datasources';
  if (hasPermission(user, PERMISSIONS.DATASET_VIEW)) return '/datasets';
  if (hasPermission(user, PERMISSIONS.DASHBOARD_VIEW)) return '/dashboards';
  if (hasPermission(user, PERMISSIONS.AUDIT_VIEW)) return '/admin/audit';
  if (canManageAnyResource(user)) return '/admin/categories';
  if (hasPermission(user, PERMISSIONS.PLATFORM_MANAGE)) return '/admin/tenants';
  return '/dashboards';
}
