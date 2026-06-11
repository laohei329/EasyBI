import { Button, Form, Input, InputNumber, Space, Typography } from 'antd';
import { MinusCircleOutlined, PlusOutlined } from '@ant-design/icons';
import type { FormInstance } from 'antd';
import type { MarkLineConfig } from '../../../types/chart';
import { chartConfigPath } from './chartFormPaths';

interface Props {
  listIndex: number;
  form: FormInstance;
  onAfterPatch?: () => void;
}

export default function DesignerChartMarksPanel({ listIndex, onAfterPatch }: Props) {
  return (
    <div style={{ marginTop: 12 }}>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        预警线（参考线）
      </Typography.Text>
      <Form.List name={chartConfigPath(listIndex, 'markLines')}>
        {(fields, { add, remove }) => (
          <>
            {fields.map((f) => (
              <Space key={f.key} wrap align="baseline" style={{ display: 'flex', marginTop: 8 }}>
                <Form.Item name={[f.name, 'value']} label="值" rules={[{ required: true }]}>
                  <InputNumber onBlur={onAfterPatch} />
                </Form.Item>
                <Form.Item name={[f.name, 'label']} label="标签">
                  <Input placeholder="目标线" style={{ width: 88 }} onBlur={onAfterPatch} />
                </Form.Item>
                <Form.Item name={[f.name, 'color']} label="颜色">
                  <Input type="color" style={{ width: 48, padding: 2 }} onBlur={onAfterPatch} />
                </Form.Item>
                <MinusCircleOutlined onClick={() => { remove(f.name); onAfterPatch?.(); }} />
              </Space>
            ))}
            <Button
              type="dashed"
              size="small"
              icon={<PlusOutlined />}
              style={{ marginTop: 8 }}
              onClick={() => {
                add({ value: 0, label: '预警' } as MarkLineConfig);
                onAfterPatch?.();
              }}
            >
              添加预警线
            </Button>
          </>
        )}
      </Form.List>
    </div>
  );
}
