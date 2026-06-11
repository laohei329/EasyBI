/**
 * 当前用户的异步 Excel 导出任务（需 dashboard:view）。
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, Space, Table, Tag, Typography, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useState } from 'react';
import {
  downloadExportTaskFile,
  listExportTasks,
} from '../../api/export';
import { invalidateExportTasks, queryKeys } from '../../api/queryKeys';
import { axiosErrorMessage } from '../../api/request';
import type { ExportTask, ExportTaskStatus } from '../../types/export';

const STATUS_META: Record<
  ExportTaskStatus,
  { color: string; label: string }
> = {
  pending: { color: 'default', label: '排队中' },
  running: { color: 'processing', label: '执行中' },
  completed: { color: 'success', label: '已完成' },
  failed: { color: 'error', label: '失败' },
};

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ExportTasksPage() {
  const queryClient = useQueryClient();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const { data: tasks = [], isLoading, refetch, isFetching } = useQuery({
    queryKey: queryKeys.exportTasks(),
    queryFn: listExportTasks,
    refetchInterval: (query) => {
      const list = query.state.data ?? [];
      const active = list.some(
        (t) => t.status === 'pending' || t.status === 'running',
      );
      return active ? 3000 : false;
    },
  });

  const handleDownload = async (task: ExportTask) => {
    if (task.status !== 'completed') return;
    setDownloadingId(task.id);
    try {
      const blob = await downloadExportTaskFile(task.id);
      triggerBlobDownload(blob, `chart-${task.resourceId}`);
      message.success('已下载');
    } catch (e: unknown) {
      message.error(axiosErrorMessage(e));
    } finally {
      setDownloadingId(null);
    }
  };

  const columns: ColumnsType<ExportTask> = [
    {
      title: '图表 ID',
      dataIndex: 'resourceId',
      ellipsis: true,
      width: 200,
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (status: ExportTaskStatus) => {
        const meta = STATUS_META[status] ?? { color: 'default', label: status };
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: '进度',
      dataIndex: 'progress',
      width: 80,
      render: (p: number) => `${p ?? 0}%`,
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      width: 180,
      render: (v: string | undefined) => v?.replace('T', ' ').slice(0, 19) ?? '—',
    },
    {
      title: '过期时间',
      dataIndex: 'expiresAt',
      width: 180,
      render: (v: string | null | undefined) =>
        v ? v.replace('T', ' ').slice(0, 19) : '—',
    },
    {
      title: '错误',
      dataIndex: 'errorMessage',
      ellipsis: true,
      render: (msg: string | null | undefined) =>
        msg ? <Typography.Text type="danger">{msg}</Typography.Text> : '—',
    },
    {
      title: '操作',
      key: 'actions',
      width: 120,
      render: (_, row) => (
        <Button
          type="link"
          size="small"
          disabled={row.status !== 'completed'}
          loading={downloadingId === row.id}
          data-testid={`export-task-download-${row.id}`}
          onClick={() => void handleDownload(row)}
        >
          下载
        </Button>
      ),
    },
  ];

  return (
    <Card
      title="导出任务"
      data-testid="export-tasks-page"
      extra={(
        <Space>
          <Button
            onClick={() => invalidateExportTasks(queryClient)}
            loading={isFetching}
          >
            刷新
          </Button>
          <Button type="primary" onClick={() => void refetch()}>
            立即刷新
          </Button>
        </Space>
      )}
    >
      <Typography.Paragraph type="secondary">
        展示当前账号提交的异步 Excel 导出；进行中的任务每 3 秒自动刷新。
      </Typography.Paragraph>
      <Table
        rowKey="id"
        loading={isLoading}
        columns={columns}
        dataSource={tasks}
        pagination={{ pageSize: 20, showSizeChanger: true }}
      />
    </Card>
  );
}
