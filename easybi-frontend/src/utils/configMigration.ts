import type { DashboardDetail, DashboardLayout, DashboardSaveRequest } from '../types/dashboard';
import { defaultLayout, syncLayoutWidgets } from '../pages/dashboard/dashboardLayout';
import { migrateChartItem, migrateLayoutConfig } from './configMigrationCore';

/** 读取 API 响应后规范化（与保存语义一致） */
export function normalizeDashboardDetail(d: DashboardDetail): DashboardDetail {
  const charts = (d.charts ?? []).map(migrateChartItem);
  const layoutConfig = migrateLayoutConfig(
    syncLayoutWidgets(d.layoutConfig ?? defaultLayout(), charts),
  );
  const canEdit = d.canEdit ?? d.canManage;
  return { ...d, charts, layoutConfig, canEdit };
}

/** 保存前强制规范化 payload */
export function normalizeDashboardForSave(body: DashboardSaveRequest): DashboardSaveRequest {
  const charts = (body.charts ?? []).map(migrateChartItem);
  const layoutConfig = migrateLayoutConfig(syncLayoutWidgets(body.layoutConfig, charts));
  return { ...body, charts, layoutConfig };
}

/** 仅规范化 layout（layout patch） */
export function normalizeLayoutForSave(layout: DashboardLayout): DashboardLayout {
  return migrateLayoutConfig(layout);
}
