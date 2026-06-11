/** 与后端 Permissions 保持一致 */
export const PERMISSIONS = {
  DASHBOARD_VIEW: 'dashboard:view',
  DASHBOARD_MANAGE: 'dashboard:manage',
  DATASET_VIEW: 'dataset:view',
  DATASET_MANAGE: 'dataset:manage',
  DATASOURCE_VIEW: 'datasource:view',
  DATASOURCE_MANAGE: 'datasource:manage',
  PLATFORM_MANAGE: 'platform:manage',
  AUDIT_VIEW: 'audit:view',
} as const;
