import { Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { OperationAuditEntry, QueryAuditEntry } from '../../../types/audit';
import { ACTION_LABELS } from './constants';

export const operationAuditColumns: ColumnsType<OperationAuditEntry> = [
  {
    title: '时间',
    dataIndex: 'createdAt',
    key: 'createdAt',
    width: 180,
    render: (v: string) => (v ? new Date(v).toLocaleString() : '—'),
  },
  {
    title: '操作',
    dataIndex: 'action',
    key: 'action',
    width: 140,
    render: (v: string) => ACTION_LABELS[v] ?? v,
  },
  {
    title: '用户',
    key: 'user',
    width: 120,
    render: (_: unknown, row: OperationAuditEntry) => row.username ?? row.userId ?? '—',
  },
  {
    title: '资源',
    key: 'resource',
    render: (_: unknown, row: OperationAuditEntry) =>
      row.resourceType
        ? `${row.resourceType}${row.resourceId ? ` / ${row.resourceId}` : ''}`
        : '—',
  },
  {
    title: '结果',
    dataIndex: 'success',
    key: 'success',
    width: 90,
    render: (v: boolean) =>
      v ? <Tag color="green">成功</Tag> : <Tag color="red">失败</Tag>,
  },
  {
    title: 'IP',
    dataIndex: 'ip',
    key: 'ip',
    width: 130,
    render: (v: string | null) => v ?? '—',
  },
  {
    title: '说明',
    key: 'detail',
    ellipsis: true,
    render: (_: unknown, row: OperationAuditEntry) =>
      row.errorMessage ?? (row.detail ? row.detail.slice(0, 120) : '—'),
  },
];

export const queryAuditColumns: ColumnsType<QueryAuditEntry> = [
  {
    title: '时间',
    dataIndex: 'createdAt',
    key: 'createdAt',
    width: 180,
    render: (v: string) => (v ? new Date(v).toLocaleString() : '—'),
  },
  {
    title: '用户',
    key: 'user',
    width: 100,
    render: (_: unknown, row: QueryAuditEntry) => row.username ?? row.userId ?? '—',
  },
  {
    title: '图表',
    dataIndex: 'chartId',
    key: 'chartId',
    width: 120,
    ellipsis: true,
  },
  {
    title: '数据集',
    dataIndex: 'datasetId',
    key: 'datasetId',
    width: 120,
    ellipsis: true,
  },
  {
    title: '耗时(ms)',
    dataIndex: 'queryTimeMs',
    key: 'queryTimeMs',
    width: 90,
    render: (v: number | null) => v ?? '—',
  },
  {
    title: '行数',
    dataIndex: 'rowCount',
    key: 'rowCount',
    width: 70,
    render: (v: number | null) => v ?? '—',
  },
  {
    title: '截断',
    key: 'truncated',
    width: 90,
    render: (_: unknown, row: QueryAuditEntry) =>
      row.truncated ? <Tag color="orange">是 ({row.rowLimit ?? '—'})</Tag> : '—',
  },
  {
    title: '缓存',
    dataIndex: 'cacheHit',
    key: 'cacheHit',
    width: 70,
    render: (v: boolean | null) =>
      v == null ? '—' : v ? <Tag color="blue">命中</Tag> : <Tag>未命中</Tag>,
  },
  {
    title: '错误',
    dataIndex: 'errorMessage',
    key: 'errorMessage',
    width: 160,
    ellipsis: true,
    render: (v: string | null) => v ?? '—',
  },
  {
    title: 'SQL 预览',
    dataIndex: 'sqlPreview',
    key: 'sqlPreview',
    ellipsis: true,
    render: (v: string | null) => v ?? '—',
  },
];
