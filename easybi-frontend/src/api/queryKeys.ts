/** TanStack Query key 工厂与 invalidate helper（避免 query key 散落）。 */
import type { QueryClient } from '@tanstack/react-query';

export const queryKeys = {
  users: () => ['users'] as const,
  userRoleOptions: () => ['user-role-options'] as const,
  roles: () => ['roles'] as const,
  rolePermissionOptions: () => ['role-permission-options'] as const,
  aclSubjects: (resourceType: string, resourceId: string) =>
    ['acl-subjects', resourceType, resourceId] as const,
  resourcePermissions: (resourceType: string, resourceId: string) =>
    ['resource-permissions', resourceType, resourceId] as const,
  datasources: () => ['datasources'] as const,
  schemas: (browseId?: string | null) => ['schemas', browseId] as const,
  tables: (browseId?: string | null, schema?: string | null) =>
    ['tables', browseId, schema] as const,
  datasets: () => ['datasets'] as const,
  datasetFields: (datasetId?: string | null) => ['dataset-fields', datasetId] as const,
  datasetFieldsPreset: (datasetId?: string | null) =>
    ['dataset-fields-preset', datasetId] as const,
  datasetFieldValues: (
    datasetId?: string | null,
    fieldName?: string | null,
    parentField?: string | null,
    cascadeField?: string | null,
    cascadeValue?: string | null,
    cascadeValuesKey?: string | null,
  ) =>
    [
      'dataset-field-values',
      datasetId,
      fieldName,
      parentField ?? '',
      cascadeField ?? '',
      cascadeValue ?? '',
      cascadeValuesKey ?? '',
    ] as const,
  exportTasks: () => ['export-tasks'] as const,
  dashboards: () => ['dashboards'] as const,
  dashboardTrash: () => ['dashboard-trash'] as const,
  dashboardVersions: (dashboardId: string) => ['dashboard-versions', dashboardId] as const,
  dashboard: (id: string) => ['dashboard', id] as const,
  dashboardQuery: (id: string, bodyKey?: string) =>
    bodyKey != null
      ? (['dashboard-query', id, bodyKey] as const)
      : (['dashboard-query', id] as const),
  designerBatch: (id: string, draftKey?: string, filterKey?: string) =>
    draftKey != null && filterKey != null
      ? (['designer-batch', id, draftKey, filterKey] as const)
      : (['designer-batch', id] as const),
  publicDashboard: (publishToken: string) => ['public-dashboard', publishToken] as const,
  publicQuery: (publishToken: string, bodyKey?: string) =>
    bodyKey != null
      ? (['public-query', publishToken, bodyKey] as const)
      : (['public-query', publishToken] as const),
  publicFieldValues: (publishToken: string) => ['public-field-values', publishToken] as const,
  dashboardFieldValues: (dashboardId: string, scopeKey?: string) =>
    scopeKey != null
      ? (['dashboard-field-values', dashboardId, scopeKey] as const)
      : (['dashboard-field-values', dashboardId] as const),
  operationAudit: (filters: unknown) => ['operation-audit', filters] as const,
  queryAudit: (filters: unknown) => ['query-audit', filters] as const,
};

export function invalidateDashboardQueries(queryClient: QueryClient, id: string) {
  void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard(id) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.dashboardQuery(id) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.designerBatch(id) });
}

export function invalidatePublicDashboardQueries(queryClient: QueryClient, publishToken: string) {
  void queryClient.invalidateQueries({ queryKey: queryKeys.publicDashboard(publishToken) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.publicQuery(publishToken) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.publicFieldValues(publishToken) });
}

/** 取消发布/轮换 token 等场景：旧 token 未知时失效全部公开页缓存。 */
export function invalidateAllPublicDashboardQueries(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: ['public-dashboard'] });
  void queryClient.invalidateQueries({ queryKey: ['public-query'] });
  void queryClient.invalidateQueries({ queryKey: ['public-field-values'] });
}

/** ACL 变更后刷新资源列表/详情及关联公开页缓存。 */
export function invalidateResourceAclQueries(
  queryClient: QueryClient,
  resourceType: 'dashboard' | 'dataset' | 'datasource',
  resourceId: string,
) {
  if (resourceType === 'dashboard') {
    invalidateDashboardListQueries(queryClient);
    invalidateDashboardQueries(queryClient, resourceId);
    invalidateAllPublicDashboardQueries(queryClient);
  } else if (resourceType === 'dataset') {
    invalidateDatasets(queryClient);
    void queryClient.invalidateQueries({ queryKey: queryKeys.datasetFields(resourceId) });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-query'] });
    void queryClient.invalidateQueries({ queryKey: ['designer-batch'] });
  } else {
    invalidateDatasources(queryClient);
  }
}

/** 用户/角色权限变更后刷新资源列表与公开页缓存。 */
export function invalidatePermissionAdminQueries(queryClient: QueryClient) {
  invalidateDashboardListQueries(queryClient);
  invalidateAllPublicDashboardQueries(queryClient);
  invalidateDatasets(queryClient);
  invalidateDatasources(queryClient);
  void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  void queryClient.invalidateQueries({ queryKey: ['resource-permissions'] });
  void queryClient.invalidateQueries({ queryKey: ['acl-subjects'] });
  void queryClient.invalidateQueries({ queryKey: ['dataset-fields'] });
  void queryClient.invalidateQueries({ queryKey: ['dashboard-query'] });
  void queryClient.invalidateQueries({ queryKey: ['designer-batch'] });
  void queryClient.invalidateQueries({ queryKey: queryKeys.users() });
  void queryClient.invalidateQueries({ queryKey: queryKeys.userRoleOptions() });
  void queryClient.invalidateQueries({ queryKey: queryKeys.roles() });
  void queryClient.invalidateQueries({ queryKey: queryKeys.rolePermissionOptions() });
  void queryClient.invalidateQueries({ queryKey: queryKeys.exportTasks() });
}

/** 登出/换用户/权限变更：移除可能含上一用户数据的 Query 缓存。 */
export function clearSessionQueryCache(queryClient: QueryClient) {
  void queryClient.removeQueries({ queryKey: ['dashboard-query'] });
  void queryClient.removeQueries({ queryKey: ['public-query'] });
  void queryClient.removeQueries({ queryKey: ['dashboard-field-values'] });
  void queryClient.removeQueries({ queryKey: ['public-field-values'] });
  void queryClient.removeQueries({ queryKey: ['public-dashboard'] });
  void queryClient.removeQueries({ queryKey: ['dashboard'] });
  void queryClient.removeQueries({ queryKey: ['designer-batch'] });
  void queryClient.removeQueries({ queryKey: ['dataset-field-values'] });
  void queryClient.removeQueries({ queryKey: ['dashboards'] });
  void queryClient.removeQueries({ queryKey: ['dashboard-trash'] });
  void queryClient.removeQueries({ queryKey: ['datasets'] });
  void queryClient.removeQueries({ queryKey: ['datasources'] });
  void queryClient.removeQueries({ queryKey: ['dataset-fields'] });
  void queryClient.removeQueries({ queryKey: ['schemas'] });
  void queryClient.removeQueries({ queryKey: ['tables'] });
  void queryClient.removeQueries({ queryKey: ['resource-permissions'] });
  void queryClient.removeQueries({ queryKey: ['acl-subjects'] });
  void queryClient.removeQueries({ queryKey: ['dataset-fields-preset'] });
  void queryClient.removeQueries({ queryKey: queryKeys.exportTasks() });
  void queryClient.removeQueries({ queryKey: queryKeys.users() });
  void queryClient.removeQueries({ queryKey: queryKeys.userRoleOptions() });
  void queryClient.removeQueries({ queryKey: queryKeys.roles() });
  void queryClient.removeQueries({ queryKey: queryKeys.rolePermissionOptions() });
}

/** 当前会话权限变更（syncSession / 403）后清理可能越权的 Query 缓存。 */
export function invalidateQueriesForSessionPermissionChange(queryClient: QueryClient) {
  invalidatePermissionAdminQueries(queryClient);
  clearSessionQueryCache(queryClient);
}

/** 数据集 CRUD 后刷新关联设计器/查数缓存。 */
export function invalidateAfterDatasetMutation(queryClient: QueryClient) {
  invalidateDatasets(queryClient);
  void queryClient.invalidateQueries({ queryKey: ['dataset-fields'] });
  void queryClient.invalidateQueries({ queryKey: ['dashboard-query'] });
  void queryClient.invalidateQueries({ queryKey: ['designer-batch'] });
}

/** 数据源 CRUD 后刷新关联数据集与设计器缓存。 */
export function invalidateAfterDataSourceMutation(queryClient: QueryClient) {
  invalidateDatasources(queryClient);
  invalidateDatasets(queryClient);
  void queryClient.invalidateQueries({ queryKey: ['dashboard-query'] });
  void queryClient.invalidateQueries({ queryKey: ['designer-batch'] });
}

export function invalidateDatasets(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: queryKeys.datasets() });
}

export function invalidateDatasources(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: queryKeys.datasources() });
}

export function invalidateDashboardListQueries(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: queryKeys.dashboards() });
  void queryClient.invalidateQueries({ queryKey: queryKeys.dashboardTrash() });
}

export function invalidateExportTasks(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: queryKeys.exportTasks() });
}
