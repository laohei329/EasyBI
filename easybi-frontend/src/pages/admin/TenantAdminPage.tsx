/**
 * 平台租户管理（需 platform:manage）。
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { useMemo, useState } from 'react';
import { createTenant, fetchTenants, updateTenant } from '../../api/tenant';
import { invalidateTenantQueries, queryKeys } from '../../api/queryKeys';
import { axiosErrorMessage } from '../../api/request';
import type { TenantCreateRequest, TenantResponse } from '../../types/tenant';

type CreateFormValues = TenantCreateRequest;

export default function TenantAdminPage() {
  const queryClient = useQueryClient();

  const { data: list = [], isLoading, isError, error } = useQuery({
    queryKey: queryKeys.tenants(),
    queryFn: fetchTenants,
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm<CreateFormValues>();

  const createMutation = useMutation({
    mutationFn: createTenant,
    onSuccess: (res) => {
      message.success(`租户 ${res.tenant.id} 已创建，管理员 ${res.adminUsername}`);
      setModalOpen(false);
      form.resetFields();
      invalidateTenantQueries(queryClient);
    },
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'suspended' }) =>
      updateTenant(id, { status }),
    onSuccess: () => {
      message.success('状态已更新');
      invalidateTenantQueries(queryClient);
    },
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
  });

  const columns = useMemo(
    () => [
      { title: '租户 ID', dataIndex: 'id', key: 'id' },
      { title: '名称', dataIndex: 'name', key: 'name' },
      {
        title: '状态',
        dataIndex: 'status',
        key: 'status',
        render: (status: string) => (
          <Tag color={status === 'active' ? 'green' : 'default'}>{status}</Tag>
        ),
      },
      { title: '套餐', dataIndex: 'plan', key: 'plan' },
      {
        title: '操作',
        key: 'actions',
        render: (_: unknown, row: TenantResponse) => (
          <Space>
            {row.status === 'active' ? (
              <Button
                size="small"
                danger
                disabled={row.id === 'default'}
                loading={statusMutation.isPending}
                onClick={() => statusMutation.mutate({ id: row.id, status: 'suspended' })}
              >
                停用
              </Button>
            ) : (
              <Button
                size="small"
                type="primary"
                loading={statusMutation.isPending}
                onClick={() => statusMutation.mutate({ id: row.id, status: 'active' })}
              >
                启用
              </Button>
            )}
          </Space>
        ),
      },
    ],
    [statusMutation.isPending, statusMutation.mutate],
  );

  return (
    <Card
      title="租户管理"
      extra={
        <Button type="primary" onClick={() => setModalOpen(true)}>
          新建租户
        </Button>
      }
    >
      {isError && (
        <Alert
          type="error"
          message={axiosErrorMessage(error)}
          style={{ marginBottom: 16 }}
          showIcon
        />
      )}
      <Table
        rowKey="id"
        loading={isLoading}
        dataSource={list}
        columns={columns}
        pagination={false}
      />
      <Typography.Paragraph type="secondary" style={{ marginTop: 16, marginBottom: 0 }}>
        新建租户会自动创建 admin/viewer 角色及首个管理员账号。default 租户不可停用。
      </Typography.Paragraph>

      <Modal
        title="新建租户"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
        destroyOnHidden
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ plan: 'standard', adminUsername: 'admin' }}
          onFinish={(values) => createMutation.mutate(values)}
        >
          <Form.Item
            name="id"
            label="租户 ID"
            rules={[
              { required: true, message: '请输入租户 ID' },
              {
                pattern: /^[a-z][a-z0-9_-]*$/,
                message: '小写字母开头，仅含 a-z、0-9、_、-',
              },
            ]}
          >
            <Input placeholder="acme" />
          </Form.Item>
          <Form.Item name="name" label="名称" rules={[{ required: true, message: '请输入名称' }]}>
            <Input placeholder="Acme Corp" />
          </Form.Item>
          <Form.Item name="plan" label="套餐">
            <Select
              options={[
                { value: 'standard', label: 'standard' },
                { value: 'enterprise', label: 'enterprise' },
              ]}
            />
          </Form.Item>
          <Typography.Title level={5} style={{ marginTop: 8 }}>
            首个管理员
          </Typography.Title>
          <Form.Item name="adminUsername" label="用户名" rules={[{ required: true }]}>
            <Input placeholder="admin" />
          </Form.Item>
          <Form.Item
            name="adminPassword"
            label="密码"
            rules={[
              { required: true, message: '请设置管理员密码' },
              { min: 6, message: '至少 6 位' },
            ]}
          >
            <Input.Password placeholder="至少 6 位" />
          </Form.Item>
          <Form.Item name="adminDisplayName" label="显示名">
            <Input placeholder="可选" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
