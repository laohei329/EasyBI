/**
 * 全局资源分类维护（bi_category）。
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Typography,
  message,
} from 'antd';
import { useMemo, useState } from 'react';
import {
  createCategory,
  deleteCategory,
  fetchCategories,
  updateCategory,
} from '../../api/categories';
import { invalidateCategories, queryKeys } from '../../api/queryKeys';
import { axiosErrorMessage } from '../../api/request';
import type { Category, CategoryRequest, CategoryType } from '../../types/category';
import { PERMISSIONS } from '../../constants/permissions';
import { hasPermission, useAuthStore } from '../../stores/useAuthStore';

function managePermissionForType(type: CategoryType): string {
  switch (type) {
    case 'datasource':
      return PERMISSIONS.DATASOURCE_MANAGE;
    case 'dataset':
      return PERMISSIONS.DATASET_MANAGE;
    default:
      return PERMISSIONS.DASHBOARD_MANAGE;
  }
}

const TYPE_OPTIONS: { value: CategoryType; label: string }[] = [
  { value: 'datasource', label: '数据源' },
  { value: 'dataset', label: '数据集' },
  { value: 'dashboard', label: '仪表盘' },
];

export default function CategoriesPage() {
  const user = useAuthStore((s) => s.user);
  const canManageType = (type: CategoryType) =>
    hasPermission(user, managePermissionForType(type));
  const queryClient = useQueryClient();
  const [filterType, setFilterType] = useState<CategoryType | undefined>(undefined);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form] = Form.useForm<CategoryRequest>();
  const formType = Form.useWatch('categoryType', form);

  const { data: list = [], isLoading } = useQuery({
    queryKey: queryKeys.categories(filterType ?? 'all'),
    queryFn: () => fetchCategories(filterType),
  });

  const nameById = useMemo(
    () => Object.fromEntries(list.map((c) => [c.id, c.name])),
    [list],
  );

  const saveMutation = useMutation({
    mutationFn: async (values: CategoryRequest) => {
      if (editing) {
        return updateCategory(editing.id, values);
      }
      return createCategory(values);
    },
    onSuccess: () => {
      message.success(editing ? '已保存' : '已创建');
      setModalOpen(false);
      setEditing(null);
      invalidateCategories(queryClient);
    },
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteCategory(id),
    onSuccess: () => {
      message.success('已删除');
      invalidateCategories(queryClient);
    },
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
  });

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      categoryType: filterType ?? 'dashboard',
      sortOrder: 0,
    });
    setModalOpen(true);
  };

  const openEdit = (row: Category) => {
    setEditing(row);
    form.setFieldsValue({
      name: row.name,
      parentId: row.parentId ?? undefined,
      categoryType: row.categoryType,
      sortOrder: row.sortOrder,
    });
    setModalOpen(true);
  };

  const parentOptions = list.filter(
    (c) => c.categoryType === (formType ?? filterType ?? 'dashboard') && c.id !== editing?.id,
  );

  return (
    <Card title="资源分类">
      <Typography.Paragraph type="secondary">
        分类为全局目录，按类型绑定到数据源、数据集或仪表盘。
      </Typography.Paragraph>
      <Space style={{ marginBottom: 16 }} wrap>
        <Select
          allowClear
          placeholder="筛选类型"
          style={{ width: 160 }}
          value={filterType}
          onChange={(v) => setFilterType(v)}
          options={TYPE_OPTIONS}
        />
        <Button type="primary" onClick={openCreate}>
          新建分类
        </Button>
      </Space>
      <Table
        rowKey="id"
        loading={isLoading}
        dataSource={list}
        pagination={{ pageSize: 20 }}
        columns={[
          { title: '名称', dataIndex: 'name' },
          {
            title: '类型',
            dataIndex: 'categoryType',
            render: (t: CategoryType) => TYPE_OPTIONS.find((o) => o.value === t)?.label ?? t,
          },
          {
            title: '父分类',
            dataIndex: 'parentId',
            render: (id: string | null) => (id ? nameById[id] ?? id : '—'),
          },
          { title: '排序', dataIndex: 'sortOrder', width: 80 },
          {
            title: '操作',
            width: 160,
            render: (_, row) =>
              canManageType(row.categoryType) ? (
                <Space>
                  <Button type="link" size="small" onClick={() => openEdit(row)}>
                    编辑
                  </Button>
                  <Popconfirm
                    title="确定删除？被引用的分类无法删除"
                    onConfirm={() => deleteMutation.mutate(row.id)}
                  >
                    <Button type="link" size="small" danger>
                      删除
                    </Button>
                  </Popconfirm>
                </Space>
              ) : null,
          },
        ]}
      />
      <Modal
        title={editing ? '编辑分类' : '新建分类'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={saveMutation.isPending}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" onFinish={(v) => saveMutation.mutate(v)}>
          <Form.Item name="name" label="名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="categoryType" label="类型" rules={[{ required: true }]}>
            <Select options={TYPE_OPTIONS} disabled={!!editing} />
          </Form.Item>
          <Form.Item name="parentId" label="父分类">
            <Select
              allowClear
              options={parentOptions.map((c) => ({ value: c.id, label: c.name }))}
            />
          </Form.Item>
          <Form.Item name="sortOrder" label="排序">
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
