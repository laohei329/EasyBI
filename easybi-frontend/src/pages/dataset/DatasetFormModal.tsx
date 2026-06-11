import {
  Button,
  Checkbox,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Typography,
} from 'antd';
import type { FormInstance } from 'antd';
import { useEffect } from 'react';
import CategorySelect from '../../components/CategorySelect';
import type { DataSource } from '../../types/datasource';
import type { Dataset, DatasetRequest } from '../../types/dataset';

interface Props {
  open: boolean;
  editing: Dataset | null;
  sources: DataSource[];
  form: FormInstance<DatasetRequest>;
  saving: boolean;
  onClose: () => void;
  onSubmit: (values: DatasetRequest) => void;
}

export default function DatasetFormModal({
  open,
  editing,
  sources,
  form,
  saving,
  onClose,
  onSubmit,
}: Props) {
  const datasetType = Form.useWatch('datasetType', form);

  useEffect(() => {
    if (!open || editing) {
      return;
    }
    form.resetFields();
    form.setFieldsValue({
      datasetType: 'table',
      cacheTtl: 300,
      publishSafe: false,
      queryConfig: { schema: 'public', table: '' },
    });
  }, [open, editing, form]);

  useEffect(() => {
    if (!open || !editing) {
      return;
    }
    form.setFieldsValue({
      name: editing.name,
      sourceId: editing.sourceId,
      datasetType: editing.datasetType,
      description: editing.description,
      categoryId: editing.categoryId ?? undefined,
      cacheTtl: editing.cacheTtl ?? 300,
      publishSafe: editing.publishSafe ?? false,
      queryConfig: { ...(editing.queryConfig as Record<string, object>) },
      relations: editing.relations?.map((r) => ({
        ...r,
        leftField: r.joinCondition?.[0]?.left_field,
        rightField: r.joinCondition?.[0]?.right_field,
      })),
      fields: editing.fields,
    });
  }, [open, editing, form]);

  return (
    <Modal
      title={editing ? '编辑数据集' : '新建数据集'}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={saving}
      width={560}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" onFinish={onSubmit}>
        <Form.Item name="name" label="名称" rules={[{ required: true }]}>
          <Input />
        </Form.Item>
        <Form.Item name="categoryId" label="分类">
          <CategorySelect categoryType="dataset" />
        </Form.Item>
        <Form.Item name="sourceId" label="数据源" rules={[{ required: true }]}>
          <Select options={sources.map((s) => ({ value: s.id, label: s.name }))} />
        </Form.Item>
        <Form.Item name="datasetType" label="类型" rules={[{ required: true }]}>
          <Select
            options={[
              { value: 'table', label: '表' },
              { value: 'sql_query', label: 'SQL' },
              { value: 'join_model', label: '多表关联' },
              { value: 'union', label: '表合并 (UNION)' },
            ]}
          />
        </Form.Item>
        {datasetType === 'table' && (
          <>
            <Form.Item name={['queryConfig', 'schema']} label="Schema">
              <Input placeholder="如 public" />
            </Form.Item>
            <Form.Item
              name={['queryConfig', 'table']}
              label="表名"
              rules={[{ required: true, message: '请输入表名' }]}
            >
              <Input />
            </Form.Item>
          </>
        )}
        {datasetType === 'sql_query' && (
          <Form.Item
            name={['queryConfig', 'sql']}
            label="SQL"
            rules={[{ required: true, message: '请输入 SELECT 语句' }]}
          >
            <Input.TextArea rows={6} placeholder="SELECT ... FROM ..." />
          </Form.Item>
        )}
        {datasetType === 'join_model' && (
          <>
            <Form.Item name={['queryConfig', 'schema']} label="Schema">
              <Input placeholder="如 easybi" />
            </Form.Item>
            <Form.Item
              name={['queryConfig', 'baseTable']}
              label="主表"
              rules={[{ required: true }]}
            >
              <Input />
            </Form.Item>
            <Form.Item name={['queryConfig', 'baseAlias']} label="主表别名">
              <Input placeholder="t0" />
            </Form.Item>
            <Typography.Text strong style={{ display: 'block', marginTop: 8 }}>
              表关联
            </Typography.Text>
            <Form.List name="relations">
              {(fields, { add, remove }) => (
                <>
                  {fields.map(({ key, name, ...rest }) => (
                    <Space key={key} align="start" style={{ display: 'flex', marginBottom: 8 }} wrap>
                      <Form.Item {...rest} name={[name, 'leftTable']} rules={[{ required: true }]}>
                        <Input placeholder="左表" style={{ width: 100 }} />
                      </Form.Item>
                      <Form.Item {...rest} name={[name, 'rightTable']} rules={[{ required: true }]}>
                        <Input placeholder="右表" style={{ width: 100 }} />
                      </Form.Item>
                      <Form.Item {...rest} name={[name, 'joinType']} initialValue="inner">
                        <Select
                          style={{ width: 90 }}
                          options={[
                            { value: 'inner', label: 'inner' },
                            { value: 'left', label: 'left' },
                            { value: 'right', label: 'right' },
                          ]}
                        />
                      </Form.Item>
                      <Form.Item {...rest} name={[name, 'leftField']} rules={[{ required: true }]}>
                        <Input placeholder="左字段" style={{ width: 90 }} />
                      </Form.Item>
                      <Form.Item {...rest} name={[name, 'rightField']} rules={[{ required: true }]}>
                        <Input placeholder="右字段" style={{ width: 90 }} />
                      </Form.Item>
                      <Button type="link" danger onClick={() => remove(name)}>
                        删除
                      </Button>
                    </Space>
                  ))}
                  <Button type="dashed" onClick={() => add()} block>
                    添加关联
                  </Button>
                </>
              )}
            </Form.List>
          </>
        )}
        {datasetType === 'union' && (
          <Form.Item
            name={['queryConfig', 'queries']}
            label="UNION 子查询 (JSON 数组)"
            tooltip='[{"sql":"SELECT ..."},{"sql":"SELECT ..."}]'
          >
            <Input.TextArea rows={6} placeholder='[{"sql":"SELECT a FROM t1"},{"sql":"SELECT b FROM t2"}]' />
          </Form.Item>
        )}
        <Form.Item name="description" label="描述">
          <Input.TextArea rows={2} />
        </Form.Item>
        <Form.Item name="cacheTtl" label="缓存 TTL（秒）">
          <InputNumber min={0} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item
          name="publishSafe"
          label="允许匿名公开仪表盘使用"
          valuePropName="checked"
          tooltip="仅当仪表盘发布为「无需登录」时生效；须为聚合/脱敏类数据集，否则公开查询会被拒绝。"
        >
          <Checkbox>标记为 publish_safe（公开白名单）</Checkbox>
        </Form.Item>
        <Typography.Text strong>字段元数据（可选）</Typography.Text>
        <Typography.Paragraph type="secondary" style={{ marginBottom: 8 }}>
          计算字段公式示例：<code>[amount] * [quantity]</code>、<code>ROUND([amount], 2)</code>
        </Typography.Paragraph>
        <Form.List name="fields">
          {(fields, { add, remove }) => (
            <>
              {fields.map(({ key, name, ...rest }) => (
                <Space key={key} align="start" style={{ display: 'flex', marginBottom: 8 }} wrap>
                  <Form.Item {...rest} name={[name, 'fieldName']} rules={[{ required: true }]}>
                    <Input placeholder="字段名" style={{ width: 120 }} />
                  </Form.Item>
                  <Form.Item {...rest} name={[name, 'displayName']}>
                    <Input placeholder="显示名" style={{ width: 100 }} />
                  </Form.Item>
                  <Form.Item {...rest} name={[name, 'dataType']} initialValue="string">
                    <Select
                      style={{ width: 90 }}
                      options={[
                        { value: 'string', label: '文本' },
                        { value: 'number', label: '数值' },
                        { value: 'date', label: '日期' },
                      ]}
                    />
                  </Form.Item>
                  <Form.Item {...rest} name={[name, 'fieldRole']} initialValue="dimension">
                    <Select
                      style={{ width: 90 }}
                      options={[
                        { value: 'dimension', label: '维度' },
                        { value: 'measure', label: '度量' },
                      ]}
                    />
                  </Form.Item>
                  <Form.Item {...rest} name={[name, 'isCalculated']} valuePropName="checked">
                    <Checkbox>计算</Checkbox>
                  </Form.Item>
                  <Form.Item noStyle shouldUpdate>
                    {() => {
                      const calc = form.getFieldValue(['fields', name, 'isCalculated']);
                      return calc ? (
                        <Form.Item
                          {...rest}
                          name={[name, 'formula']}
                          rules={[{ required: true, message: '请输入公式' }]}
                        >
                          <Input placeholder="[amount]*[quantity]" style={{ width: 220 }} />
                        </Form.Item>
                      ) : null;
                    }}
                  </Form.Item>
                  <Button type="link" danger onClick={() => remove(name)}>
                    删除
                  </Button>
                </Space>
              ))}
              <Button type="dashed" onClick={() => add()} block>
                添加字段
              </Button>
            </>
          )}
        </Form.List>
      </Form>
    </Modal>
  );
}
