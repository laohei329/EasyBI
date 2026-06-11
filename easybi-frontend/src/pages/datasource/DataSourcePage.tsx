/**
 * 数据源列表：CRUD、测试连接、元数据浏览。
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
  Tree,
  Typography,
  message,
} from 'antd';
import type { DataNode } from 'antd/es/tree';
import { useMemo, useState } from 'react';
import ResourceAclDrawer from '../../components/ResourceAclDrawer';
import {
  createDataSource,
  deleteDataSource,
  fetchColumns,
  fetchDataSources,
  fetchSchemas,
  fetchTables,
  testDataSource,
  testDataSourceById,
  updateDataSource,
} from '../../api/datasource';
import { invalidateDatasources, queryKeys } from '../../api/queryKeys';
import { axiosErrorMessage } from '../../api/request';
import type { DataSource, DataSourceRequest } from '../../types/datasource';
import CategorySelect from '../../components/CategorySelect';
import { useCategoryNameMap } from '../../hooks/useCategoryNameMap';
import { PERMISSIONS } from '../../constants/permissions';
import { useCanManage } from '../../stores/useAuthStore';
import { SQL_DIALECT_OPTIONS, inferSqlDialectFromJdbcUrl } from '../../utils/jdbcDialect';

export default function DataSourcePage() {
  const queryClient = useQueryClient();
  const canManage = useCanManage(PERMISSIONS.DATASOURCE_MANAGE);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DataSource | null>(null);
  const [browseId, setBrowseId] = useState<string | null>(null);
  const [selectedSchema, setSelectedSchema] = useState<string | null>(null);
  const [aclOpen, setAclOpen] = useState(false);
  const [aclTarget, setAclTarget] = useState<DataSource | null>(null);
  const [form] = Form.useForm<DataSourceRequest>();
  const sourceType = Form.useWatch('sourceType', form) ?? 'mysql';
  const isJdbc = sourceType === 'jdbc';
  const categoryNames = useCategoryNameMap('datasource');

  const {
    data: list = [],
    isLoading,
    isError: listError,
    error: listErr,
  } = useQuery({
    queryKey: queryKeys.datasources(),
    queryFn: fetchDataSources,
  });

  const saveMutation = useMutation({
    mutationFn: async (values: DataSourceRequest) => {
      if (editing) {
        return updateDataSource(editing.id, values);
      }
      return createDataSource(values);
    },
    onSuccess: () => {
      message.success('保存成功');
      setModalOpen(false);
      setEditing(null);
      invalidateDatasources(queryClient);
    },
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
  });

  const testMutation = useMutation({
    mutationFn: (values: DataSourceRequest) => testDataSource(values),
    onSuccess: (r) =>
      message[r.success ? 'success' : 'error'](
        r.success ? `连接成功 (${r.latencyMs}ms)` : r.message,
      ),
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
  });

  const { data: schemas = [] } = useQuery({
    queryKey: queryKeys.schemas(browseId),
    queryFn: () => fetchSchemas(browseId!),
    enabled: !!browseId,
  });

  const { data: tables = [] } = useQuery({
    queryKey: queryKeys.tables(browseId, selectedSchema),
    queryFn: () => fetchTables(browseId!, selectedSchema!),
    enabled: !!browseId && !!selectedSchema,
  });

  const treeData: DataNode[] = useMemo(() => {
    if (!browseId) return [];
    return schemas.map((s) => ({
      title: s.name,
      key: `schema:${s.name}`,
      children: selectedSchema === s.name
        ? tables.map((t) => ({
            title: t.name,
            key: `table:${s.name}:${t.name}`,
            isLeaf: false,
          }))
        : [],
    }));
  }, [schemas, tables, browseId, selectedSchema]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      sourceType: 'postgresql',
      config: { port: 5432 },
      maxPoolSize: 10,
      queryTimeoutMs: 30000,
    });
    setModalOpen(true);
  };

  const openEdit = (row: DataSource) => {
    setEditing(row);
    form.setFieldsValue({
      name: row.name,
      sourceType: row.sourceType,
      config: { ...row.config, password: '' },
      maxPoolSize: row.maxPoolSize,
      queryTimeoutMs: row.queryTimeoutMs,
      categoryId: row.categoryId ?? undefined,
    });
    setModalOpen(true);
  };

  const onTreeSelect = async (_keys: React.Key[], info: { node: DataNode }) => {
    const key = String(info.node.key);
    if (key.startsWith('schema:')) {
      setSelectedSchema(key.replace('schema:', ''));
      return;
    }
    if (key.startsWith('table:') && browseId) {
      const rest = key.slice('table:'.length);
      const sep = rest.indexOf(':');
      if (sep < 0) return;
      const schema = rest.slice(0, sep);
      const table = rest.slice(sep + 1);
      try {
        const cols = await fetchColumns(browseId, schema, table);
        Modal.info({
          title: `${schema}.${table} 字段`,
          width: 560,
          content: (
            <Table
              size="small"
              pagination={false}
              dataSource={cols.map((c) => ({ key: c.name, ...c }))}
              columns={[
                { title: '字段', dataIndex: 'name' },
                { title: '类型', dataIndex: 'dataType' },
                { title: '可空', dataIndex: 'nullable', render: (v: boolean) => (v ? '是' : '否') },
              ]}
            />
          ),
        });
      } catch (e: unknown) {
        message.error(axiosErrorMessage(e));
      }
    }
  };

  return (
    <Card
      title="数据源管理"
      extra={
        canManage && (
          <Button type="primary" data-testid="datasource-create-btn" onClick={openCreate}>
            新建数据源
          </Button>
        )
      }
    >
      {listError && (
        <Typography.Text type="danger" style={{ display: 'block', marginBottom: 8 }}>
          {axiosErrorMessage(listErr)}
        </Typography.Text>
      )}
      <Table
        loading={isLoading}
        rowKey="id"
        dataSource={list}
        columns={[
          { title: '名称', dataIndex: 'name' },
          {
            title: '分类',
            dataIndex: 'categoryId',
            render: (id: string | null | undefined) =>
              id ? categoryNames[id] ?? id : '—',
          },
          { title: '类型', dataIndex: 'sourceType' },
          {
            title: '连接',
            render: (_, r) =>
              r.sourceType === 'jdbc' && r.config.jdbcUrl
                ? r.config.jdbcUrl
                : `${r.config.host ?? ''}:${r.config.port ?? ''}/${r.config.database ?? ''}`,
          },
          { title: '状态', dataIndex: 'status' },
          {
            title: '操作',
            render: (_, row) => (
              <Space>
                <Button size="small" onClick={() => setBrowseId(row.id)}>
                  浏览
                </Button>
                {canManage && (
                  <>
                    <Button
                      size="small"
                      onClick={() => {
                        setAclTarget(row);
                        setAclOpen(true);
                      }}
                    >
                      授权
                    </Button>
                    <Button
                      size="small"
                      onClick={() =>
                        testDataSourceById(row.id).then((r) =>
                          message[r.success ? 'success' : 'error'](r.message),
                        )
                      }
                    >
                      测试
                    </Button>
                    <Button size="small" onClick={() => openEdit(row)}>
                      编辑
                    </Button>
                    <Popconfirm
                      title="确认删除？"
                      onConfirm={() =>
                        deleteDataSource(row.id).then(() =>
                          invalidateDatasources(queryClient),
                        )
                      }
                    >
                      <Button size="small" danger>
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

      {browseId && (
        <Card size="small" title="元数据浏览" style={{ marginTop: 16 }}>
          <Tree treeData={treeData} onSelect={onTreeSelect} />
        </Card>
      )}

      <Modal
        title={editing ? '编辑数据源' : '新建数据源'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={saveMutation.isPending}
        width={640}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={(v) => saveMutation.mutate(v)}
        >
          <Form.Item name="name" label="名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="categoryId" label="分类">
            <CategorySelect categoryType="datasource" />
          </Form.Item>
          <Form.Item name="sourceType" label="类型" rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'mysql', label: 'MySQL' },
                { value: 'postgresql', label: 'PostgreSQL' },
                { value: 'jdbc', label: '通用 JDBC' },
              ]}
            />
          </Form.Item>
          <Typography.Text strong>连接配置</Typography.Text>
          {isJdbc ? (
            <>
              <Form.Item
                name={['config', 'jdbcUrl']}
                label="JDBC URL"
                rules={[{ required: true }]}
                extra="Oracle：jdbc:oracle:thin:@//host:1521/serviceName · SQL Server：jdbc:sqlserver://host:1433;databaseName=db"
              >
                <Input
                  data-testid="datasource-jdbc-url"
                  placeholder="jdbc:oracle:thin:@//host:1521/ORCL 或 jdbc:sqlserver://host:1433;databaseName=db"
                  onBlur={(e) => {
                    const inferred = inferSqlDialectFromJdbcUrl(e.target.value);
                    if (inferred) {
                      form.setFieldValue(['config', 'sqlDialect'], inferred);
                    }
                  }}
                />
              </Form.Item>
              <Form.Item
                name={['config', 'driverClassName']}
                label="驱动类名"
                rules={[{ required: true }]}
                extra="Oracle：oracle.jdbc.OracleDriver · SQL Server：com.microsoft.sqlserver.jdbc.SQLServerDriver"
              >
                <Input placeholder="oracle.jdbc.OracleDriver" />
              </Form.Item>
              <Form.Item name={['config', 'sqlDialect']} label="查询 SQL 方言" initialValue="mysql">
                <Select options={[...SQL_DIALECT_OPTIONS]} />
              </Form.Item>
            </>
          ) : (
            <>
              <Form.Item name={['config', 'host']} label="主机" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item name={['config', 'port']} label="端口" rules={[{ required: true }]}>
                <InputNumber style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item name={['config', 'database']} label="数据库" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </>
          )}
          <Form.Item name={['config', 'username']} label="用户名" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item
            name={['config', 'password']}
            label={editing ? '密码（留空则不修改）' : '密码'}
            rules={editing ? [] : [{ required: true }]}
          >
            <Input.Password />
          </Form.Item>
          <Form.Item name={['config', 'schema']} label="默认 Schema / Catalog">
            <Input placeholder="如 public；MySQL 可填库名" />
          </Form.Item>
          <Space>
            <Button
              onClick={() =>
                testMutation.mutate(form.getFieldsValue() as DataSourceRequest)
              }
              loading={testMutation.isPending}
            >
              测试连接
            </Button>
          </Space>
        </Form>
      </Modal>

      {aclTarget && (
        <ResourceAclDrawer
          open={aclOpen}
          onClose={() => {
            setAclOpen(false);
            setAclTarget(null);
          }}
          resourceType="datasource"
          resourceId={aclTarget.id}
          resourceLabel={aclTarget.name}
        />
      )}
    </Card>
  );
}
