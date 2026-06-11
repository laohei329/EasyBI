import { Form, Select, Typography } from 'antd';
import { useMemo } from 'react';
import type { FormInstance } from 'antd';
import type { ChartItem } from '../../../types/dashboard';
import type { ChartQueryResult, ChartType } from '../../../types/chart';
import { chartFieldName } from './chartFormPaths';
import { isGroupedTableMode } from '../../../utils/tableChartMode';
import { resolveTableDesignerColumnOptions } from '../../../utils/tableColumns';
import { isTableFamily, narrowFormConfig } from './designerChartConfig';

const ORDER_OPTIONS = [
  { value: 'asc', label: '升序' },
  { value: 'desc', label: '降序' },
];

interface Props {
  listIndex: number;
  form: FormInstance;
  chartType: ChartType | undefined;
  previewQuery?: ChartQueryResult;
  onAfterPatch?: () => void;
}

/** 表格：默认排序列（列头点击可临时覆盖） */
export default function DesignerTableSortPanel({
  listIndex,
  form,
  chartType,
  previewQuery,
  onAfterPatch,
}: Props) {
  const chart = Form.useWatch(['charts', listIndex], form) as ChartItem | undefined;
  const sortField = Form.useWatch(
    chartFieldName(listIndex, 'config', 'tableSort', 'field'),
    form,
  );

  const columnOptions = useMemo(() => {
    if (!chart?.config || !chartType || !isTableFamily(chartType)) return [];
    const tableCfg = narrowFormConfig(chart.config, 'table');
    const grouped = isGroupedTableMode(chart.config, chartType);
    return resolveTableDesignerColumnOptions(
      previewQuery?.error ? undefined : previewQuery?.columns,
      tableCfg.dimensions,
      grouped ? tableCfg.measures : undefined,
      grouped,
    );
  }, [chart?.config, chartType, previewQuery]);

  return (
    <div style={{ marginTop: 12, marginBottom: 12 }}>
      <Typography.Text type="secondary">排序（列头点击可临时改；此处为默认排序）</Typography.Text>
      <Form.Item name={chartFieldName(listIndex, 'config', 'tableSort', 'field')} label="排序字段">
        <Select
          allowClear
          placeholder={columnOptions.length ? '选择字段' : '请先在上方配置列'}
          options={columnOptions}
          onChange={onAfterPatch}
        />
      </Form.Item>
      <Form.Item name={chartFieldName(listIndex, 'config', 'tableSort', 'order')} label="排序方式">
        <Select
          options={ORDER_OPTIONS}
          disabled={!sortField}
          placeholder="升序 / 降序"
          onChange={onAfterPatch}
        />
      </Form.Item>
    </div>
  );
}
