/**
 * 角色管理（需 role:manage）。
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { useMemo, useState } from 'react';
import {
  createRole,
  deleteRole,
  fetchRolePermissionOptions,
  fetchRoles,
  updateRole,
} from '../../api/role';
import { queryKeys, invalidatePermissionAdminQueries } from '../../api/queryKeys';
import { axiosErrorMessage } from '../../api/request';
import { useAuthStore } from '../../stores/useAuthStore';
import type { RoleCreateRequest, RoleResponse, RoleUpdateRequest } from '../../types/role';
import { PERMISSION_LABELS } from '../../constants/permissions';

type CreateForm = RoleCreateRequest;
type EditForm = RoleUpdateRequest & { name?: string };

export default function RoleAdminPage() {
  const queryClient = useQueryClient();

  const { data: roles = [], isLoading, isError, error } = useQuery({
    queryKey: queryKeys.roles(),
    queryFn: fetchRoles,
  });

  const { data: permissionOptions = [] } = useQuery({
    queryKey: queryKeys.rolePermissionOptions(),
    queryFn: fetchRolePermissionOptions,
  });

  const permissionSelectOptions = useMemo(
    () =>
      permissionOptions.map((p) => ({
        value: p,
        label: `${PERMISSION_LABELS[p]} (${p})`,
      })),
    [permissionOptions],
  );

  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState<RoleResponse | null>(null);
  const [createForm] = Form.useForm<CreateForm>();
  const [editForm] = Form.useForm<EditForm>();

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.roles() });
    void queryClient.invalidateQueries({ queryKey: queryKeys.userRoleOptions() });
    void queryClient.invalidateQueries({ queryKey: ['acl-subjects'] });
    invalidatePermissionAdminQueries(queryClient);
    void useAuthStore.getState().forceSyncSession();
  };

  const createMutation = useMutation({
    mutationFn: createRole,
    onSuccess: () => {
      message.success('角色已创建');
      setCreateOpen(false);
      createForm.resetFields();
      invalidate();
    },
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: RoleUpdateRequest }) => updateRole(id, body),
    onSuccess: () => {
      message.success('角色已更新');
      setEditOpen(false);
      setEditing(null);
      editForm.resetFields();
      invalidate();
    },
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteRole,
    onSuccess: () => {
      message.success('角色已删除');
      invalidate();
    },
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
  });

  const openEdit = (row: RoleResponse) => {
    setEditing(row);
    editForm.setFieldsValue({
      name: row.name,
      description: row.description ?? undefined,
      permissions: row.permissions,
    });
    setEditOpen(true);
  };

  const columns = useMemo(
    () => [
      {
        title: '角色名',
        dataIndex: 'name',
        key: 'name',
        render: (name: string, row: RoleResponse) => (
          <Space>
            {name}
            {row.builtin ? <Tag>内置</Tag> : null}
          </Space>
        ),
      },
      {
        title: '描述',
        dataIndex: 'description',
        key: 'description',
        ellipsis: true,
        render: (v: string | null | undefined) => v ?? '—',
      },
      {
        title: '权限',
        key: 'permissions',
        render: (_: unknown, row: RoleResponse) =>
          row.permissions?.length ? (
            <Typography.Text ellipsis={{ tooltip: row.permissions.join(', ') }}>
              {row.permissions.length} 项
            </Typography.Text>
          ) : (
            '—'
          ),
      },
      {
        title: '操作',
        key: 'actions',
        render: (_: unknown, row: RoleResponse) => (
          <Space>
            <Button size="small" onClick={() => openEdit(row)}>
              编辑
            </Button>
            {!row.builtin ? (
              <Popconfirm title="确认删除该角色？" onConfirm={() => deleteMutation.mutate(row.id)}>
                <Button size="small" danger loading={deleteMutation.isPending}>
                  删除
                </Button>
              </Popconfirm>
            ) : null}
          </Space>
        ),
      },
    ],
    [deleteMutation.isPending, deleteMutation.mutate],
  );

  return (
    <Card
      title="角色管理"
      extra={
        <Button type="primary" onClick={() => setCreateOpen(true)}>
          新建角色
        </Button>
      }
    >
      {isError && (
        <Alert type="error" message={axiosErrorMessage(error)} style={{ marginBottom: 16 }} showIcon />
      )}
      <Table rowKey="id" loading={isLoading} dataSource={roles} columns={columns} pagination={false} />
      <Typography.Paragraph type="secondary" style={{ marginTop: 16, marginBottom: 0 }}>
        内置角色 admin / viewer 不可删除，可调整权限与描述。已分配给用户的自定义角色需先解除关联才能删除。
      </Typography.Paragraph>

      <Modal
        title="新建角色"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => createForm.submit()}
        confirmLoading={createMutation.isPending}
        destroyOnHidden
      >
        <Form form={createForm} layout="vertical" onFinish={(values) => createMutation.mutate(values)}>
          <Form.Item
            name="name"
            label="角色名"
            rules={[
              { required: true, message: '请输入角色名' },
              { pattern: /^[a-zA-Z][a-zA-Z0-9_-]*$/, message: '字母开头，仅含字母数字_- ' },
            ]}
            extra="不可使用 admin、viewer 等保留名"
          >
            <Input placeholder="analyst" />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={2} placeholder="可选" />
          </Form.Item>
          <Form.Item
            name="permissions"
            label="权限"
            rules={[{ required: true, message: '请选择至少一项权限' }]}
          >
            <Select mode="multiple" options={permissionSelectOptions} placeholder="选择权限" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`编辑角色：${editing?.name ?? ''}`}
        open={editOpen}
        onCancel={() => {
          setEditOpen(false);
          setEditing(null);
        }}
        onOk={() => editForm.submit()}
        confirmLoading={updateMutation.isPending}
        destroyOnHidden
      >
        <Form
          form={editForm}
          layout="vertical"
          onFinish={(values) => {
            if (!editing) return;
            updateMutation.mutate({
              id: editing.id,
              body: {
                description: values.description,
                permissions: values.permissions,
              },
            });
          }}
        >
          <Form.Item name="name" label="角色名">
            <Input disabled />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item
            name="permissions"
            label="权限"
            rules={[{ required: true, message: '请选择至少一项权限' }]}
          >
            <Select mode="multiple" options={permissionSelectOptions} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
