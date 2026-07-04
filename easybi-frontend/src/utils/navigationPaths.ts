import { EXPORT_TASKS_PATH } from '../constants/publicPublish';
import { PERMISSIONS } from '../constants/permissions';
import type { AuthUser } from '../stores/useAuthStore';
import { hasPermission } from '../stores/useAuthStore';

/** 侧栏与默认首页共用的可访问路由（按优先级排序）。 */
export function listAppNavigationPaths(user: AuthUser | null): string[] {
  const paths: string[] = [];
  if (hasPermission(user, PERMISSIONS.DATASOURCE_VIEW)) paths.push('/datasources');
  if (hasPermission(user, PERMISSIONS.DATASET_VIEW)) paths.push('/datasets');
  if (hasPermission(user, PERMISSIONS.DASHBOARD_VIEW)) {
    paths.push('/dashboards', EXPORT_TASKS_PATH);
  }
  if (hasPermission(user, PERMISSIONS.USER_MANAGE)) paths.push('/admin/users');
  if (hasPermission(user, PERMISSIONS.ROLE_MANAGE)) paths.push('/admin/roles');
  if (hasPermission(user, PERMISSIONS.AUDIT_VIEW)) paths.push('/admin/audit');
  return paths;
}
