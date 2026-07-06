import { HistoryOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Drawer, List, Modal, Space, Typography, message } from 'antd';
import { useState } from 'react';
import {
  invalidateAllPublicDashboardQueries,
  invalidateDashboardListQueries,
  invalidateDashboardQueries,
  queryKeys,
} from '../../../api/queryKeys';
import { fetchDashboard, fetchDashboardVersions, rollbackDashboard } from '../../../api/dashboard';
import { axiosErrorMessage } from '../../../api/request';
import { useDashboardStore } from '../../../stores/useDashboardStore';

interface Props {
  dashboardId: string;
}

export default function DesignerVersionHistoryDrawer({ dashboardId }: Props) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const version = useDashboardStore((s) => s.version);
  const loadDashboard = useDashboardStore((s) => s.loadDashboard);
  const setVersion = useDashboardStore((s) => s.setVersion);
  const markClean = useDashboardStore((s) => s.markClean);
  const bumpLayoutPatchEpoch = useDashboardStore((s) => s.bumpLayoutPatchEpoch);
  const dirty = useDashboardStore((s) => s.dirty);

  const { data: versions = [], isLoading, refetch } = useQuery({
    queryKey: queryKeys.dashboardVersions(dashboardId),
    queryFn: () => fetchDashboardVersions(dashboardId),
    enabled: open && !!dashboardId,
  });

  const rollbackMutation = useMutation({
    mutationFn: (targetVersion: number) => rollbackDashboard(dashboardId, targetVersion),
    onSuccess: async (res) => {
      message.success(`已回滚至版本 v${res.version}`);
      setVersion(res.version);
      const detail = await fetchDashboard(dashboardId);
      loadDashboard(detail);
      markClean();
      invalidateDashboardQueries(queryClient, dashboardId);
      invalidateDashboardListQueries(queryClient);
      invalidateAllPublicDashboardQueries(queryClient);
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboardVersions(dashboardId) });
      setOpen(false);
    },
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
  });

  const handleRollback = (targetVersion: number) => {
    const doRollback = () => {
      bumpLayoutPatchEpoch();
      rollbackMutation.mutate(targetVersion);
    };
    if (dirty) {
      Modal.confirm({
        title: `回滚至版本 v${targetVersion}？`,
        content: '当前有未保存的编辑，回滚将丢失这些更改并覆盖为历史快照。',
        okText: '回滚',
        okType: 'danger',
        cancelText: '取消',
        onOk: doRollback,
      });
      return;
    }
    Modal.confirm({
      title: `回滚至版本 v${targetVersion}？`,
      content: '将用该版本快照覆盖当前仪表盘配置，并生成新版本号。',
      okText: '回滚',
      okType: 'danger',
      cancelText: '取消',
      onOk: doRollback,
    });
  };

  return (
    <>
      <Button size="small" icon={<HistoryOutlined />} onClick={() => setOpen(true)}>
        版本历史
      </Button>
      <Drawer
        title="版本历史"
        open={open}
        onClose={() => setOpen(false)}
        width={420}
        extra={
          <Button size="small" onClick={() => refetch()}>
            刷新
          </Button>
        }
      >
        <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
          当前版本 v{version}。回滚会创建新版本，不会删除历史记录。
        </Typography.Paragraph>
        <List
          loading={isLoading}
          dataSource={versions}
          locale={{ emptyText: '暂无版本快照（发布后会自动创建）' }}
          renderItem={(item) => (
            <List.Item
              actions={[
                <Button
                  key="rollback"
                  type="link"
                  size="small"
                  danger
                  disabled={item.version === version || rollbackMutation.isPending}
                  onClick={() => handleRollback(item.version)}
                >
                  回滚
                </Button>,
              ]}
            >
              <List.Item.Meta
                title={
                  <Space>
                    <span>v{item.version}</span>
                    {item.version === version && (
                      <Typography.Text type="success" style={{ fontSize: 12 }}>
                        当前
                      </Typography.Text>
                    )}
                  </Space>
                }
                description={
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {item.createdAt ? new Date(item.createdAt).toLocaleString() : '—'}
                    {item.createdBy ? ` · ${item.createdBy}` : ''}
                  </Typography.Text>
                }
              />
            </List.Item>
          )}
        />
      </Drawer>
    </>
  );
}
