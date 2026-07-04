/** 与后端 Permissions 保持一致 */
export const PERMISSIONS = {
  DASHBOARD_VIEW: 'dashboard:view',
  DASHBOARD_MANAGE: 'dashboard:manage',
  DATASET_VIEW: 'dataset:view',
  DATASET_MANAGE: 'dataset:manage',
  DATASOURCE_VIEW: 'datasource:view',
  DATASOURCE_MANAGE: 'datasource:manage',
  AUDIT_VIEW: 'audit:view',
  USER_MANAGE: 'user:manage',
  ROLE_MANAGE: 'role:manage',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

const PERMISSION_SET = new Set<string>(Object.values(PERMISSIONS));

export function isPermission(value: string): value is Permission {
  return PERMISSION_SET.has(value);
}

/** 从 API 权限列表中过滤出已知 Permission（忽略未知项）。 */
export function parsePermissions(raw?: string[] | null): Permission[] {
  if (!raw?.length) return [];
  return raw.filter(isPermission);
}

/** 角色管理 / ACL UI 展示用（与 PERMISSIONS 同步）。 */
export const PERMISSION_LABELS: Record<Permission, string> = {
  [PERMISSIONS.DATASOURCE_VIEW]: '数据源查看',
  [PERMISSIONS.DATASOURCE_MANAGE]: '数据源管理',
  [PERMISSIONS.DATASET_VIEW]: '数据集查看',
  [PERMISSIONS.DATASET_MANAGE]: '数据集管理',
  [PERMISSIONS.DASHBOARD_VIEW]: '仪表盘查看',
  [PERMISSIONS.DASHBOARD_MANAGE]: '仪表盘管理',
  [PERMISSIONS.AUDIT_VIEW]: '审计查看',
  [PERMISSIONS.USER_MANAGE]: '用户管理',
  [PERMISSIONS.ROLE_MANAGE]: '角色管理',
};
