import { Checkbox, Form, Space, Typography } from 'antd';
import type { FormInstance } from 'antd';
import { chartFieldName } from './chartFormPaths';

interface Props {
  listIndex: number;
  form: FormInstance;
  onAfterPatch?: () => void;
}

export default function DesignerPivotTotalsPanel({ listIndex, onAfterPatch }: Props) {
  return (
    <div style={{ marginTop: 12 }}>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        小计 / 合计（S2 透视表）
      </Typography.Text>
      <Space wrap style={{ marginTop: 8 }}>
        <Form.Item
          name={chartFieldName(listIndex, 'config', 'pivotTotals', 'rowSubTotal')}
          valuePropName="checked"
        >
          <Checkbox defaultChecked onChange={onAfterPatch}>
            行小计
          </Checkbox>
        </Form.Item>
        <Form.Item
          name={chartFieldName(listIndex, 'config', 'pivotTotals', 'rowGrandTotal')}
          valuePropName="checked"
        >
          <Checkbox defaultChecked onChange={onAfterPatch}>
            行合计
          </Checkbox>
        </Form.Item>
        <Form.Item
          name={chartFieldName(listIndex, 'config', 'pivotTotals', 'colSubTotal')}
          valuePropName="checked"
        >
          <Checkbox defaultChecked onChange={onAfterPatch}>
            列小计
          </Checkbox>
        </Form.Item>
        <Form.Item
          name={chartFieldName(listIndex, 'config', 'pivotTotals', 'colGrandTotal')}
          valuePropName="checked"
        >
          <Checkbox defaultChecked onChange={onAfterPatch}>
            列合计
          </Checkbox>
        </Form.Item>
      </Space>
    </div>
  );
}
