/**
 * 用户管理（需 user:manage）。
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
  createUser,
  disableUser,
  fetchUserRoleOptions,
  fetchUsers,
  updateUser,
} from '../../api/user';
import { queryKeys, invalidatePermissionAdminQueries } from '../../api/queryKeys';
import { axiosErrorMessage } from '../../api/request';
import { useAuthStore } from '../../stores/useAuthStore';
import type { UserCreateRequest, UserResponse, UserUpdateRequest } from '../../types/user';

type CreateForm = UserCreateRequest;
type EditForm = UserUpdateRequest & { username?: string };

export default function UserAdminPage() {
  const queryClient = useQueryClient();
  const currentUsername = useAuthStore((s) => s.user?.username);
  const currentUserRecord = useAuthStore((s) => s.user);

  const { data: users = [], isLoading, isError, error } = useQuery({
    queryKey: queryKeys.users(),
    queryFn: fetchUsers,
  });

  const { data: roleOptions = [] } = useQuery({
    queryKey: queryKeys.userRoleOptions(),
    queryFn: fetchUserRoleOptions,
  });

  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState<UserResponse | null>(null);
  const [createForm] = Form.useForm<CreateForm>();
  const [editForm] = Form.useForm<EditForm>();

  const roleSelectOptions = useMemo(
    () => roleOptions.map((r) => ({ value: r.id, label: r.name })),
    [roleOptions],
  );

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.users() });
    void queryClient.invalidateQueries({ queryKey: ['acl-subjects'] });
    invalidatePermissionAdminQueries(queryClient);
    void useAuthStore.getState().forceSyncSession();
  };

  const createMutation = useMutation({
    mutationFn: createUser,
    onSuccess: () => {
      message.success('用户已创建');
      setCreateOpen(false);
      createForm.resetFields();
      invalidate();
    },
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: UserUpdateRequest }) => updateUser(id, body),
    onSuccess: () => {
      message.success('用户已更新');
      setEditOpen(false);
      setEditing(null);
      editForm.resetFields();
      invalidate();
    },
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
  });

  const disableMutation = useMutation({
    mutationFn: disableUser,
    onSuccess: () => {
      message.success('用户已停用');
      invalidate();
    },
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
  });

  const openEdit = (row: UserResponse) => {
    setEditing(row);
    editForm.setFieldsValue({
      username: row.username,
      displayName: row.displayName,
      status: row.status as 'active' | 'disabled',
      roleIds: row.roleIds,
    });
    setEditOpen(true);
  };

  const columns = useMemo(
    () => [
      { title: '用户名', dataIndex: 'username', key: 'username' },
      { title: '显示名', dataIndex: 'displayName', key: 'displayName' },
      {
        title: '状态',
        dataIndex: 'status',
        key: 'status',
        render: (status: string) => (
          <Tag color={status === 'active' ? 'green' : 'default'}>
            {status === 'active' ? '启用' : '停用'}
          </Tag>
        ),
      },
      {
        title: '角色',
        key: 'roles',
        render: (_: unknown, row: UserResponse) =>
          row.roleNames?.length
            ? row.roleNames.map((name) => <Tag key={name}>{name}</Tag>)
            : '—',
      },
      {
        title: '操作',
        key: 'actions',
        render: (_: unknown, row: UserResponse) => {
          const isSelf = row.username === currentUsername;
          return (
            <Space>
              <Button size="small" disabled={isSelf} onClick={() => openEdit(row)}>
                编辑
              </Button>
              {row.status === 'active' ? (
                <Popconfirm
                  title="确认停用该用户？"
                  disabled={isSelf}
                  onConfirm={() => disableMutation.mutate(row.id)}
                >
                  <Button size="small" danger disabled={isSelf} loading={disableMutation.isPending}>
                    停用
                  </Button>
                </Popconfirm>
              ) : (
                <Button
                  size="small"
                  onClick={() =>
                    updateMutation.mutate({ id: row.id, body: { status: 'active' } })
                  }
                >
                  启用
                </Button>
              )}
            </Space>
          );
        },
      },
    ],
    [currentUsername, disableMutation.isPending, disableMutation.mutate, updateMutation],
  );

  return (
    <Card
      title="用户管理"
      extra={
        <Button type="primary" onClick={() => setCreateOpen(true)}>
          新建用户
        </Button>
      }
    >
      {isError && (
        <Alert type="error" message={axiosErrorMessage(error)} style={{ marginBottom: 16 }} showIcon />
      )}
      <Table rowKey="id" loading={isLoading} dataSource={users} columns={columns} pagination={false} />
      <Typography.Paragraph type="secondary" style={{ marginTop: 16, marginBottom: 0 }}>
        不能编辑或停用当前登录账号
        {currentUserRecord?.username ? `（${currentUserRecord.username}）` : ''}。
      </Typography.Paragraph>

      <Modal
        title="新建用户"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => createForm.submit()}
        confirmLoading={createMutation.isPending}
        destroyOnHidden
      >
        <Form
          form={createForm}
          layout="vertical"
          initialValues={{ roleIds: roleOptions[0]?.id ? [roleOptions[0].id] : [] }}
          onFinish={(values) => createMutation.mutate(values)}
        >
          <Form.Item
            name="username"
            label="用户名"
            rules={[{ required: true, message: '请输入用户名' }, { min: 2 }]}
          >
            <Input placeholder="letters/numbers" />
          </Form.Item>
          <Form.Item
            name="password"
            label="密码"
            rules={[{ required: true, message: '请设置密码' }, { min: 6 }]}
          >
            <Input.Password />
          </Form.Item>
          <Form.Item name="displayName" label="显示名">
            <Input placeholder="可选" />
          </Form.Item>
          <Form.Item
            name="roleIds"
            label="角色"
            rules={[{ required: true, message: '请选择至少一个角色' }]}
          >
            <Select mode="multiple" options={roleSelectOptions} placeholder="选择角色" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`编辑用户：${editing?.username ?? ''}`}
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
            const body: UserUpdateRequest = {
              displayName: values.displayName,
              status: values.status,
              roleIds: values.roleIds,
            };
            if (values.password) {
              body.password = values.password;
            }
            updateMutation.mutate({ id: editing.id, body });
          }}
        >
          <Form.Item name="username" label="用户名">
            <Input disabled />
          </Form.Item>
          <Form.Item name="displayName" label="显示名">
            <Input />
          </Form.Item>
          <Form.Item name="status" label="状态">
            <Select
              options={[
                { value: 'active', label: '启用' },
                { value: 'disabled', label: '停用' },
              ]}
            />
          </Form.Item>
          <Form.Item name="password" label="重置密码" extra="留空则不修改">
            <Input.Password placeholder="至少 6 位" />
          </Form.Item>
          <Form.Item
            name="roleIds"
            label="角色"
            rules={[{ required: true, message: '请选择至少一个角色' }]}
          >
            <Select mode="multiple" options={roleSelectOptions} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
