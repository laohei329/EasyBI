import type { Dayjs } from 'dayjs';

export const OPERATION_ACTION_OPTIONS = [
  { value: 'auth.login', label: '登录' },
  { value: 'auth.refresh', label: '刷新令牌' },
  { value: 'dashboard.create', label: '创建仪表盘' },
  { value: 'dashboard.save', label: '保存仪表盘' },
  { value: 'dashboard.patchLayout', label: '布局自动保存' },
  { value: 'dashboard.publish', label: '发布仪表盘' },
  { value: 'dashboard.rotatePublishToken', label: '轮换公开链接' },
  { value: 'dashboard.unpublish', label: '取消发布' },
  { value: 'dashboard.rollback', label: '版本回滚' },
  { value: 'dashboard.delete', label: '删除仪表盘' },
  { value: 'dashboard.restore', label: '恢复仪表盘' },
  { value: 'dashboard.purge', label: '彻底删除仪表盘' },
  { value: 'datasource.create', label: '创建数据源' },
  { value: 'datasource.update', label: '更新数据源' },
  { value: 'datasource.delete', label: '删除数据源' },
  { value: 'dataset.create', label: '创建数据集' },
  { value: 'dataset.update', label: '更新数据集' },
  { value: 'dataset.delete', label: '删除数据集' },
  { value: 'export.chart', label: '导出图表' },
  { value: 'permission.grant', label: '授权' },
  { value: 'permission.revoke', label: '撤销授权' },
  { value: 'tenant.create', label: '创建租户' },
  { value: 'tenant.update', label: '更新租户' },
];

export const ACTION_LABELS: Record<string, string> = Object.fromEntries(
  OPERATION_ACTION_OPTIONS.map((o) => [o.value, o.label]),
);

export const RESOURCE_TYPE_OPTIONS = [
  { value: 'dashboard', label: 'dashboard' },
  { value: 'tenant', label: 'tenant' },
  { value: 'user', label: 'user' },
  { value: 'dataset', label: 'dataset' },
  { value: 'datasource', label: 'datasource' },
  { value: 'chart', label: 'chart' },
];

export function formatAuditRange(range: [Dayjs, Dayjs] | null): { from?: string; to?: string } {
  if (!range) return {};
  return {
    from: range[0].startOf('day').format('YYYY-MM-DDTHH:mm:ss'),
    to: range[1].endOf('day').format('YYYY-MM-DDTHH:mm:ss'),
  };
}
