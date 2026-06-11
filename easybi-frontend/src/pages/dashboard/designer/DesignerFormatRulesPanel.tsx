import { Button, Form, Input, InputNumber, Select, Space, Typography } from 'antd';
import { MinusCircleOutlined, PlusOutlined } from '@ant-design/icons';
import type { FormInstance } from 'antd';
import { useMemo } from 'react';
import { CONDITION_OP_OPTIONS } from '../../../constants/conditionOps';
import type { ChartConfig, ChartQueryResult, ChartType, FormatRule, FormatTarget } from '../../../types/chart';
import { chartConfigPath } from './chartFormPaths';
import { resolveTableDesignerColumnOptions } from '../../../utils/tableColumns';
import { isGroupedTableMode } from '../../../utils/tableChartMode';
import { defaultFormatTarget, isCartesianFamily, isTabularFamily, narrowFormConfig } from './designerChartConfig';

interface Props {
  listIndex: number;
  form: FormInstance;
  chartType: ChartType | undefined;
  previewQuery?: ChartQueryResult;
  onAfterPatch?: () => void;
}

const TARGET_OPTIONS = [
  { value: 'cell', label: '表格单元格' },
  { value: 'series', label: '图表系列' },
];

export default function DesignerFormatRulesPanel({
  listIndex,
  form,
  chartType,
  previewQuery,
  onAfterPatch,
}: Props) {
  const defaultTarget = defaultFormatTarget(chartType);
  const watchedConfig = Form.useWatch(['charts', listIndex, 'config'], form) as ChartConfig | undefined;
  const measureIndexOptions = useMemo(() => {
    if (!chartType || !isCartesianFamily(chartType)) {
      return [0, 1, 2].map((i) => ({ value: i, label: String(i) }));
    }
    const narrowed = narrowFormConfig(watchedConfig ?? { chartType, dimensions: [], measures: [] }, chartType);
    const n = Math.max(1, Math.min(6, (narrowed.measures ?? []).filter((m) => m.field_name?.trim()).length || 1));
    return Array.from({ length: n }, (_, i) => ({ value: i, label: String(i) }));
  }, [chartType, watchedConfig]);

  const cellFieldOptions = useMemo(() => {
    if (!chartType || !isTabularFamily(chartType)) return [];
    const cfg = watchedConfig ?? { chartType, dimensions: [], measures: [] };
    const grouped = isGroupedTableMode(cfg, chartType);
    return resolveTableDesignerColumnOptions(
      previewQuery?.error ? undefined : previewQuery?.columns,
      cfg.dimensions ?? [],
      grouped ? cfg.measures : undefined,
      grouped,
    );
  }, [chartType, watchedConfig, previewQuery]);

  const targetOptions = useMemo(() => {
    if (defaultTarget === 'cell') {
      return TARGET_OPTIONS.filter((o) => o.value === 'cell');
    }
    return TARGET_OPTIONS.filter((o) => o.value === 'series');
  }, [defaultTarget]);

  return (
    <div style={{ marginTop: 12 }}>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        条件格式（统一规则：表格着色 / 图表系列着色）
      </Typography.Text>
      <Form.List name={chartConfigPath(listIndex, 'formatRules')}>
        {(fields, { add, remove }) => (
          <>
            {fields.map((f) => (
              <Space key={f.key} wrap align="baseline" style={{ display: 'flex', marginTop: 8 }}>
                <Form.Item name={[f.name, 'target']} label="作用域" initialValue={defaultTarget}>
                  <Select
                    style={{ width: 110 }}
                    options={targetOptions}
                    disabled={targetOptions.length <= 1}
                    onChange={onAfterPatch}
                  />
                </Form.Item>
                <Form.Item noStyle shouldUpdate>
                  {() => {
                    const target = form.getFieldValue([
                      'charts',
                      listIndex,
                      'config',
                      'formatRules',
                      f.name,
                      'target',
                    ]) as FormatTarget | undefined;
                    if (target === 'series') {
                      return (
                        <Form.Item name={[f.name, 'measureIndex']} label="度量序" initialValue={0}>
                          <Select
                            style={{ width: 72 }}
                            options={measureIndexOptions}
                            onChange={onAfterPatch}
                          />
                        </Form.Item>
                      );
                    }
                    return (
                      <Form.Item
                        name={[f.name, 'field']}
                        label="字段"
                        rules={[{ required: true, message: '必填' }]}
                      >
                        {cellFieldOptions.length > 0 ? (
                          <Select
                            placeholder="选择列"
                            style={{ width: 120 }}
                            options={cellFieldOptions}
                            onChange={onAfterPatch}
                          />
                        ) : (
                          <Input placeholder="列名" style={{ width: 88 }} onBlur={onAfterPatch} />
                        )}
                      </Form.Item>
                    );
                  }}
                </Form.Item>
                <Form.Item name={[f.name, 'op']} label="条件" initialValue="gt">
                  <Select style={{ width: 100 }} options={[...CONDITION_OP_OPTIONS]} onChange={onAfterPatch} />
                </Form.Item>
                <Form.Item name={[f.name, 'value']} label="值" rules={[{ required: true }]}>
                  <InputNumber style={{ width: 88 }} onBlur={onAfterPatch} />
                </Form.Item>
                <Form.Item name={[f.name, 'color']} label="颜色">
                  <Input type="color" style={{ width: 48, padding: 2 }} onBlur={onAfterPatch} />
                </Form.Item>
                <Form.Item noStyle shouldUpdate>
                  {() => {
                    const target = form.getFieldValue([
                      'charts',
                      listIndex,
                      'config',
                      'formatRules',
                      f.name,
                      'target',
                    ]) as FormatTarget | undefined;
                    if (target !== 'cell') return null;
                    return (
                      <Form.Item name={[f.name, 'background']} label="背景">
                        <Input type="color" style={{ width: 48, padding: 2 }} onBlur={onAfterPatch} />
                      </Form.Item>
                    );
                  }}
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
                const rule: FormatRule =
                  defaultTarget === 'cell'
                    ? { target: 'cell', field: cellFieldOptions[0]?.value ?? '', op: 'gt', value: 0 }
                    : { target: 'series', measureIndex: 0, op: 'gt', value: 0, color: '#ff4d4f' };
                add(rule);
                onAfterPatch?.();
              }}
            >
              添加规则
            </Button>
          </>
        )}
      </Form.List>
    </div>
  );
}
