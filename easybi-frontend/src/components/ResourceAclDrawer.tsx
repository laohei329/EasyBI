/**
 * 资源级 ACL 管理：对接 PermissionController（user/role + view/edit/manage/deny）。
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Drawer,
  Form,
  Input,
  Popconfirm,
  Select,
  Space,
  Table,
  Typography,
  message,
} from 'antd';
import { useEffect, useMemo } from 'react';
import {
  fetchAclSubjects,
  grantResourcePermission,
  listResourcePermissions,
  revokeResourcePermission,
} from '../api/permission';
import { invalidateResourceAclQueries, queryKeys } from '../api/queryKeys';
import { axiosErrorMessage } from '../api/request';
import { useAuthStore } from '../stores/useAuthStore';
import type {
  AclPermission,
  AclSubjectType,
  ResourceAclType,
  ResourcePermissionRequest,
} from '../types/permission';

const PERMISSION_OPTIONS: { value: AclPermission; label: string }[] = [
  { value: 'view', label: '查看 (view)' },
  { value: 'edit', label: '编辑 (edit)' },
  { value: 'manage', label: '管理 (manage)' },
  { value: 'deny', label: '拒绝 (deny)' },
];

const SUBJECT_OPTIONS: { value: AclSubjectType; label: string }[] = [
  { value: 'user', label: '用户' },
  { value: 'role', label: '角色' },
];

export interface ResourceAclDrawerProps {
  open: boolean;
  onClose: () => void;
  resourceType: ResourceAclType;
  resourceId: string;
  resourceLabel?: string;
  /** 当前用户在该资源上的 manage ACL（API 字段 canResourceManage） */
  resourceCanResourceManage?: boolean;
}

export default function ResourceAclDrawer({
  open,
  onClose,
  resourceType,
  resourceId,
  resourceLabel,
  resourceCanResourceManage = false,
}: ResourceAclDrawerProps) {
  const canOpen = open && resourceCanResourceManage;

  const queryClient = useQueryClient();
  const [form] = Form.useForm<ResourcePermissionRequest>();
  const subjectType = Form.useWatch('subjectType', form) as AclSubjectType | undefined;

  const queryKey = useMemo(
    () => queryKeys.resourcePermissions(resourceType, resourceId),
    [resourceType, resourceId],
  );

  const { data: list = [], isLoading, isError, error } = useQuery({
    queryKey,
    queryFn: () => listResourcePermissions(resourceType, resourceId),
    enabled: canOpen && !!resourceId,
  });

  const { data: subjects } = useQuery({
    queryKey: queryKeys.aclSubjects(resourceType, resourceId),
    queryFn: () => fetchAclSubjects(resourceType, resourceId),
    enabled: canOpen,
    staleTime: 60_000,
  });

  const subjectOptions = useMemo(() => {
    const pool = subjectType === 'user' ? subjects?.users : subjects?.roles;
    return (pool ?? []).map((s) => ({
      value: s.subjectId,
      label: s.label,
    }));
  }, [subjects, subjectType]);

  const subjectLabelByKey = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of subjects?.users ?? []) {
      map.set(`user:${s.subjectId}`, s.label);
    }
    for (const s of subjects?.roles ?? []) {
      map.set(`role:${s.subjectId}`, s.label);
    }
    return map;
  }, [subjects]);

  useEffect(() => {
    if (canOpen) {
      form.setFieldsValue({
        resourceType,
        resourceId,
        subjectType: 'role',
        permission: 'view',
      });
    }
  }, [canOpen, resourceType, resourceId, form]);

  const grantMutation = useMutation({
    mutationFn: grantResourcePermission,
    onSuccess: () => {
      message.success('授权已添加');
      form.resetFields(['subjectId', 'permission']);
      form.setFieldsValue({ resourceType, resourceId, subjectType: 'role', permission: 'view' });
      queryClient.invalidateQueries({ queryKey });
      invalidateResourceAclQueries(queryClient, resourceType, resourceId);
      void useAuthStore.getState().forceSyncSession();
    },
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
  });

  const revokeMutation = useMutation({
    mutationFn: revokeResourcePermission,
    onSuccess: () => {
      message.success('已撤销');
      queryClient.invalidateQueries({ queryKey });
      invalidateResourceAclQueries(queryClient, resourceType, resourceId);
      void useAuthStore.getState().forceSyncSession();
    },
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
  });

  const title = resourceLabel
    ? `访问控制 — ${resourceLabel}`
    : `访问控制 — ${resourceType}`;

  return (
    <Drawer title={title} open={canOpen} onClose={onClose} width={560} destroyOnHidden>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="资源 ACL 说明"
        description="仅系统管理员（内置 role-admin）可绕过资源 ACL（含 deny）。其他用户须在本页显式授权，deny 优先；资源已有 ACL 记录时，全局 manage/view 不能替代 allow。"
      />
      {isError && (
        <Typography.Text type="danger" style={{ display: 'block', marginBottom: 8 }}>
          {axiosErrorMessage(error)}
        </Typography.Text>
      )}
      <Form
        form={form}
        layout="vertical"
        onFinish={(values) => grantMutation.mutate(values)}
        style={{ marginBottom: 16 }}
      >
        <Form.Item name="resourceType" hidden>
          <Input />
        </Form.Item>
        <Form.Item name="resourceId" hidden>
          <Input />
        </Form.Item>
        <Space wrap align="start" style={{ width: '100%' }}>
          <Form.Item
            name="subjectType"
            label="主体类型"
            rules={[{ required: true }]}
            style={{ minWidth: 120 }}
          >
            <Select
              options={SUBJECT_OPTIONS}
              onChange={() => form.setFieldValue('subjectId', undefined)}
            />
          </Form.Item>
          <Form.Item
            name="subjectId"
            label="主体"
            rules={[{ required: true, message: '请选择用户或角色' }]}
            style={{ minWidth: 240, flex: 1 }}
          >
            <Select
              showSearch
              placeholder="选择用户或角色"
              options={subjectOptions}
              optionFilterProp="label"
              loading={!subjects}
            />
          </Form.Item>
          <Form.Item
            name="permission"
            label="权限"
            rules={[{ required: true }]}
            style={{ minWidth: 140 }}
          >
            <Select options={PERMISSION_OPTIONS} />
          </Form.Item>
          <Form.Item label=" ">
            <Button
              type="primary"
              htmlType="submit"
              data-testid="acl-grant-submit"
              loading={grantMutation.isPending}
            >
              添加
            </Button>
          </Form.Item>
        </Space>
      </Form>
      <Table
        size="small"
        rowKey="id"
        loading={isLoading}
        dataSource={list}
        pagination={false}
        columns={[
          {
            title: '主体',
            key: 'subject',
            render: (_, r) => {
              const key = `${r.subjectType}:${r.subjectId}`;
              const label = subjectLabelByKey.get(key);
              return label ? `${label} (${key})` : key;
            },
          },
          { title: '权限', dataIndex: 'permission', width: 90 },
          {
            title: '操作',
            width: 80,
            render: (_, row) => (
              <Popconfirm
                title="撤销该授权？"
                onConfirm={() => revokeMutation.mutate(row.id)}
              >
                <Button type="link" size="small" danger loading={revokeMutation.isPending}>
                  撤销
                </Button>
              </Popconfirm>
            ),
          },
        ]}
      />
    </Drawer>
  );
}
