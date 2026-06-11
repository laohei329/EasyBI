import { Form, Input, Select, Switch, Typography } from 'antd';
import type { FormInstance } from 'antd';
import { useMemo } from 'react';
import type { ChartType } from '../../../types/chart';
import { resolveLegendVisible } from '../../../utils/chartStyle';
import { isCartesianFamily } from './designerChartConfig';
import { chartFieldName } from './chartFormPaths';

const LEGEND_OPTIONS = [
  { value: 'top', label: '顶部' },
  { value: 'bottom', label: '底部' },
  { value: 'left', label: '左侧' },
  { value: 'right', label: '右侧' },
];

const TITLE_ALIGN = [
  { value: 'left', label: '左' },
  { value: 'center', label: '中' },
  { value: 'right', label: '右' },
];

interface Props {
  listIndex: number;
  form: FormInstance;
  chartType?: ChartType;
  onAfterPatch?: () => void;
}

export default function DesignerStylePanel({ listIndex, form, chartType, onAfterPatch }: Props) {
  const styleShowLegend = Form.useWatch(chartFieldName(listIndex, 'config', 'style', 'showLegend'), form);
  const legendPosition = Form.useWatch(chartFieldName(listIndex, 'config', 'style', 'legendPosition'), form);
  const series = Form.useWatch(chartFieldName(listIndex, 'config', 'series'), form);
  const measures = Form.useWatch(chartFieldName(listIndex, 'config', 'measures'), form);
  const showLegendControls = isCartesianFamily(chartType) || chartType === 'pie';

  const legendConfigSnapshot = useMemo(() => {
    if (!isCartesianFamily(chartType)) return undefined;
    return { series: series ?? [], measures: measures ?? [] };
  }, [chartType, series, measures]);

  const legendVisible = resolveLegendVisible(
    { showLegend: styleShowLegend, legendPosition },
    legendConfigSnapshot,
  );

  return (
    <div style={{ marginTop: 12, marginBottom: 12 }}>
      <Typography.Text type="secondary">样式（标题对齐 / 图例 / 配色）</Typography.Text>
      <Form.Item name={chartFieldName(listIndex, 'config', 'style', 'titleAlign')} label="标题对齐">
        <Select options={TITLE_ALIGN} allowClear placeholder="默认" onChange={onAfterPatch} />
      </Form.Item>
      {showLegendControls && (
        <>
          <Form.Item
            name={chartFieldName(listIndex, 'config', 'style', 'showLegend')}
            label="显示图例"
            valuePropName="checked"
            tooltip="柱状/折线：图例为度量名；饼图：图例为分类项。分类轴标签仍在坐标轴上。"
            getValueProps={(value?: boolean) => ({
              checked: resolveLegendVisible(
                { showLegend: value, legendPosition },
                legendConfigSnapshot,
              ),
            })}
          >
            <Switch onChange={onAfterPatch} />
          </Form.Item>
          <Form.Item name={chartFieldName(listIndex, 'config', 'style', 'legendPosition')} label="图例位置">
            <Select
              options={LEGEND_OPTIONS}
              allowClear
              placeholder={legendVisible ? '默认顶部' : '先开启图例'}
              disabled={!legendVisible}
              onChange={onAfterPatch}
            />
          </Form.Item>
        </>
      )}
      <Form.Item
        name={chartFieldName(listIndex, 'config', 'style', 'colorPalette')}
        label="系列颜色"
        tooltip="逗号分隔的 hex，如 #5470c6,#91cc75"
        getValueFromEvent={(e: React.ChangeEvent<HTMLInputElement>) =>
          e.target.value
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        }
        getValueProps={(v?: string[]) => ({ value: v?.join(', ') ?? '' })}
      >
        <Input placeholder="#5470c6, #91cc75" onBlur={onAfterPatch} />
      </Form.Item>
    </div>
  );
}
