import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  Button,
  Card,
  Collapse,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Space,
  Switch,
  Table,
  Typography,
  message,
} from 'antd';
import { Link, useNavigate } from 'react-router-dom';
import {
  createDashboard,
  deleteDashboard,
  fetchDashboardTrash,
  fetchDashboards,
  publishDashboard,
  purgeDashboard,
  restoreDashboard,
  rotatePublishToken,
  unpublishDashboard,
} from '../../api/dashboard';
import { invalidateDashboardListQueries, queryKeys } from '../../api/queryKeys';
import ResourceAclDrawer from '../../components/ResourceAclDrawer';
import CategorySelect from '../../components/CategorySelect';
import { useCategoryNameMap } from '../../hooks/useCategoryNameMap';
import type {
  DashboardCreateRequest,
  DashboardSummary,
  DashboardTrashSummary,
  PublishRequest,
} from '../../types/dashboard';
import { PERMISSIONS } from '../../constants/permissions';
import { axiosErrorMessage } from '../../api/request';
import { useCanManage } from '../../stores/useAuthStore';

export default function DashboardListPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const canManage = useCanManage(PERMISSIONS.DASHBOARD_MANAGE);
  const [createOpen, setCreateOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishTarget, setPublishTarget] = useState<DashboardSummary | null>(null);
  const [publishMode, setPublishMode] = useState<'publish' | 'rotate'>('publish');
  const [aclOpen, setAclOpen] = useState(false);
  const [aclTarget, setAclTarget] = useState<DashboardSummary | null>(null);
  const [form] = Form.useForm<DashboardCreateRequest>();
  const [publishForm] = Form.useForm<{ expiresInDays?: number; requireAuth?: boolean }>();

  const { data = [], isLoading, isError, error } = useQuery({
    queryKey: queryKeys.dashboards(),
    queryFn: fetchDashboards,
  });

  const categoryNames = useCategoryNameMap('dashboard');

  const { data: trash = [], isLoading: trashLoading } = useQuery({
    queryKey: queryKeys.dashboardTrash(),
    queryFn: fetchDashboardTrash,
    enabled: canManage,
  });

  const openPublishModal = (row: DashboardSummary, mode: 'publish' | 'rotate') => {
    setPublishTarget(row);
    setPublishMode(mode);
    publishForm.setFieldsValue({
      expiresInDays: undefined,
      requireAuth: row.publishRequireAuth ?? true,
    });
    setPublishOpen(true);
  };

  const publishMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body?: PublishRequest }) =>
      publishMode === 'rotate' ? rotatePublishToken(id, body) : publishDashboard(id, body),
    onSuccess: (res) => {
      message.success(publishMode === 'rotate' ? '公开链接已轮换' : '已发布');
      setPublishOpen(false);
      invalidateDashboardListQueries(queryClient);
      if (res.publishToken) {
        const url = `${window.location.origin}/public/dashboard/${res.publishToken}`;
        const expiry = res.publishTokenExpiresAt
          ? `，过期：${new Date(res.publishTokenExpiresAt).toLocaleString()}`
          : '（永不过期）';
        message.info(`公开链接：${url}${expiry}`, 10);
      }
    },
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
  });

  const unpublishMutation = useMutation({
    mutationFn: unpublishDashboard,
    onSuccess: () => {
      message.success('已取消发布，公开链接已失效');
      invalidateDashboardListQueries(queryClient);
    },
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
  });

  const createMutation = useMutation({
    mutationFn: createDashboard,
    onSuccess: (res) => {
      message.success('创建成功');
      setCreateOpen(false);
      form.resetFields();
      invalidateDashboardListQueries(queryClient);
      navigate(`/dashboards/${res.id}/design`);
    },
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteDashboard,
    onSuccess: () => {
      message.success('已移至回收站');
      invalidateDashboardListQueries(queryClient);
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboardTrash() });
    },
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
  });

  const restoreMutation = useMutation({
    mutationFn: restoreDashboard,
    onSuccess: () => {
      message.success('已恢复');
      invalidateDashboardListQueries(queryClient);
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboardTrash() });
    },
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
  });

  const purgeMutation = useMutation({
    mutationFn: purgeDashboard,
    onSuccess: () => {
      message.success('已彻底删除');
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboardTrash() });
    },
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
  });

  return (
    <Card
      title="仪表盘"
      extra={
        canManage && (
          <Button type="primary" data-testid="dashboard-create-btn" onClick={() => setCreateOpen(true)}>
            新建仪表盘
          </Button>
        )
      }
    >
      {isError && (
        <Typography.Text type="danger" style={{ display: 'block', marginBottom: 8 }}>
          {axiosErrorMessage(error)}
        </Typography.Text>
      )}
      <Table
        loading={isLoading}
        rowKey="id"
        dataSource={data}
        columns={[
          {
            title: '名称',
            dataIndex: 'name',
            render: (name: string, row) => (
              <Link to={`/dashboards/${row.id}`} onClick={(e) => e.stopPropagation()}>
                {name}
              </Link>
            ),
          },
          { title: '描述', dataIndex: 'description' },
          {
            title: '分类',
            dataIndex: 'categoryId',
            render: (id: string | null | undefined) =>
              id ? categoryNames[id] ?? id : '—',
          },
          { title: '版本', dataIndex: 'version' },
          {
            title: '发布',
            dataIndex: 'published',
            render: (v: boolean) => (v ? '已发布' : '草稿'),
          },
          {
            title: '操作',
            render: (_, row) => (
              <Space onClick={(e) => e.stopPropagation()}>
                <Button type="text" size="small" onClick={() => navigate(`/dashboards/${row.id}`)}>
                  查看
                </Button>
                {canManage && (
                  <>
                    <Button
                      type="text"
                      size="small"
                      onClick={() => navigate(`/dashboards/${row.id}/design`)}
                    >
                      设计
                    </Button>
                    <Button
                      type="text"
                      size="small"
                      data-testid={`dashboard-acl-${row.id}`}
                      onClick={() => {
                        setAclTarget(row);
                        setAclOpen(true);
                      }}
                    >
                      授权
                    </Button>
                    {row.published ? (
                      <>
                        <Button
                          type="text"
                          size="small"
                          loading={publishMutation.isPending}
                          onClick={() => openPublishModal(row, 'rotate')}
                        >
                          轮换链接
                        </Button>
                        <Button
                          type="text"
                          size="small"
                          danger
                          loading={unpublishMutation.isPending}
                          onClick={() => unpublishMutation.mutate(row.id)}
                        >
                          取消发布
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="text"
                        size="small"
                        data-testid={`dashboard-publish-${row.id}`}
                        loading={publishMutation.isPending}
                        onClick={() => openPublishModal(row, 'publish')}
                      >
                        发布
                      </Button>
                    )}
                    <Popconfirm
                      title="将移至回收站，可在回收站恢复或彻底删除，确认？"
                      onConfirm={() => deleteMutation.mutate(row.id)}
                    >
                      <Button
                        type="text"
                        size="small"
                        danger
                        data-testid={`dashboard-delete-${row.id}`}
                        loading={deleteMutation.isPending}
                      >
                        删除
                      </Button>
                    </Popconfirm>
                  </>
                )}
              </Space>
            ),
          },
        ]}
      />

      {canManage && (
        <Collapse
          style={{ marginTop: 16 }}
          data-testid="dashboard-trash-panel"
          items={[
            {
              key: 'trash',
              label: `回收站 (${trash.length})`,
              children: (
                <Table
                  size="small"
                  rowKey="id"
                  loading={trashLoading}
                  dataSource={trash}
                  pagination={false}
                  columns={[
                    { title: '名称', dataIndex: 'name' },
                    { title: '描述', dataIndex: 'description' },
                    { title: '版本', dataIndex: 'version' },
                    {
                      title: '删除时间',
                      dataIndex: 'deletedAt',
                      render: (v: string) => (v ? new Date(v).toLocaleString() : '—'),
                    },
                    {
                      title: '操作',
                      render: (_: unknown, row: DashboardTrashSummary) => (
                        <Space>
                          <Button
                            type="link"
                            size="small"
                            data-testid={`dashboard-restore-${row.id}`}
                            loading={restoreMutation.isPending}
                            onClick={() => restoreMutation.mutate(row.id)}
                          >
                            恢复
                          </Button>
                            <Popconfirm
                            title="彻底删除后无法恢复，确认？"
                            onConfirm={() => purgeMutation.mutate(row.id)}
                          >
                            <Button
                              type="link"
                              size="small"
                              danger
                              data-testid={`dashboard-purge-${row.id}`}
                              loading={purgeMutation.isPending}
                            >
                              彻底删除
                            </Button>
                          </Popconfirm>
                        </Space>
                      ),
                    },
                  ]}
                />
              ),
            },
          ]}
        />
      )}

      <Modal
        title="新建仪表盘"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => form.submit()}
        okButtonProps={{ 'data-testid': 'dashboard-create-ok' }}
        confirmLoading={createMutation.isPending}
      >
        <Form form={form} layout="vertical" onFinish={(v) => createMutation.mutate(v)}>
          <Form.Item name="name" label="名称" rules={[{ required: true }]}>
            <Input data-testid="dashboard-create-name" />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item name="categoryId" label="分类">
            <CategorySelect categoryType="dashboard" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={publishMode === 'rotate' ? '轮换公开链接' : '发布仪表盘'}
        open={publishOpen}
        onCancel={() => setPublishOpen(false)}
        onOk={() => publishForm.submit()}
        okButtonProps={{ 'data-testid': 'dashboard-publish-ok' }}
        confirmLoading={publishMutation.isPending}
        destroyOnHidden
      >
        <Form
          form={publishForm}
          layout="vertical"
          onFinish={(values) => {
            if (!publishTarget) return;
            const body: PublishRequest = {
              requireAuth: values.requireAuth ?? true,
            };
            if (values.expiresInDays != null && values.expiresInDays > 0) {
              body.expiresInDays = values.expiresInDays;
            }
            publishMutation.mutate({ id: publishTarget.id, body });
          }}
        >
          <Typography.Paragraph type="secondary">
            {publishMode === 'rotate'
              ? '将生成新的 publishToken，旧链接立即失效。不填有效天数则保持原过期策略。'
              : '发布后可通过公开链接访问。不填有效天数表示链接永不过期。'}
          </Typography.Paragraph>
          <Form.Item
            name="requireAuth"
            label="访问方式"
            valuePropName="checked"
            tooltip="关闭=匿名只读（图表所用数据集须勾选 publish_safe）；开启=访客须登录且受行级权限约束。"
          >
            <Switch
              data-testid="dashboard-publish-require-auth"
              checkedChildren="需登录"
              unCheckedChildren="匿名公开"
            />
          </Form.Item>
          <Form.Item name="expiresInDays" label="有效天数（可选）">
            <InputNumber min={1} max={3650} placeholder="留空 = 永不过期" style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>

      {aclTarget && (
        <ResourceAclDrawer
          open={aclOpen}
          onClose={() => {
            setAclOpen(false);
            setAclTarget(null);
          }}
          resourceType="dashboard"
          resourceId={aclTarget.id}
          resourceLabel={aclTarget.name}
        />
      )}
    </Card>
  );
}
