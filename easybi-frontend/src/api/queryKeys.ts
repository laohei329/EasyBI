/** TanStack Query key 工厂与 invalidate helper（避免 query key 散落）。 */
import type { QueryClient } from '@tanstack/react-query';

export const queryKeys = {
  tenantCurrent: () => ['tenant-current'] as const,
  tenants: () => ['tenants'] as const,
  categories: (categoryType?: string | null) =>
    categoryType != null && categoryType !== 'all'
      ? (['categories', categoryType] as const)
      : (['categories'] as const),
  aclSubjects: () => ['acl-subjects'] as const,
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
}

export function invalidateCategories(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: queryKeys.categories() });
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

export function invalidateTenantQueries(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: queryKeys.tenants() });
}

export function invalidateExportTasks(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: queryKeys.exportTasks() });
}
