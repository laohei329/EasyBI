/**
 * 图表数据配置：帆软式字段面板 + 槽位（维度/度量/行/列）。
 */
import { MinusCircleOutlined, PlusOutlined } from '@ant-design/icons';
import { Button, Checkbox, Form, Input, Select, Space, Typography } from 'antd';
import type { FormInstance } from 'antd';
import { chartTypeOptions, getChartPlugin, remapChartConfigForTypeChange } from './registry';
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchDataset } from '../../api/dataset';
import { queryKeys } from '../../api/queryKeys';
import { isDateField } from '../../pages/dashboard/designer/fieldMeta';
import type { ChartItem } from '../../types/dashboard';
import type { ChartQueryResult, ChartType } from '../../types/chart';
import {
  isCartesianFamily,
  isMetricOnlyFamily,
  isTabularFamily,
} from '../../pages/dashboard/designer/designerChartConfig';
import ChartFieldBinder from '../../pages/dashboard/designer/ChartFieldBinder';
import DesignerStylePanel from '../../pages/dashboard/designer/DesignerStylePanel';
import DesignerTableSortPanel from '../../pages/dashboard/designer/DesignerTableSortPanel';
import DesignerFormatRulesPanel from '../../pages/dashboard/designer/DesignerFormatRulesPanel';
import DesignerChartMarksPanel from '../../pages/dashboard/designer/DesignerChartMarksPanel';
import DesignerPivotTotalsPanel from '../../pages/dashboard/designer/DesignerPivotTotalsPanel';
import { resolveEditorCapabilities } from '../../pages/dashboard/designer/chartEditorCapabilities';
import { chartFieldName } from '../../pages/dashboard/designer/chartFormPaths';

interface Props {
  listIndex: number;
  form: FormInstance;
  datasetOptions: { value: string; label: string }[];
  previewQuery?: ChartQueryResult;
  onAfterPatch?: () => void;
}

export default function ChartEditorPanel({
  listIndex,
  form,
  datasetOptions,
  previewQuery,
  onAfterPatch,
}: Props) {
  const chartType = Form.useWatch(chartFieldName(listIndex, 'chartType'), form) as ChartType | undefined;
  const datasetId = Form.useWatch(chartFieldName(listIndex, 'datasetId'), form) as string | undefined;
  const chartConfig = Form.useWatch(chartFieldName(listIndex, 'config'), form);
  const plugin = chartType ? getChartPlugin(chartType) : undefined;
  const caps = resolveEditorCapabilities(chartType);
  const typeOptions = useMemo(
    () => chartTypeOptions(chartConfig),
    [chartConfig],
  );
  const kpiCompareEnabled = Form.useWatch(
    chartFieldName(listIndex, 'config', 'kpiCompare', 'enabled'),
    form,
  ) as boolean | undefined;
  const { data: kpiDataset } = useQuery({
    queryKey: queryKeys.datasetFields(datasetId),
    queryFn: () => fetchDataset(datasetId!),
    enabled: chartType === 'kpi' && !!datasetId,
  });
  const dateFieldOptions = useMemo(
    () =>
      (kpiDataset?.fields ?? [])
        .filter((f) => isDateField(f))
        .map((f) => ({
          value: f.fieldName,
          label: f.displayName?.trim() ? `${f.displayName} (${f.fieldName})` : f.fieldName,
        })),
    [kpiDataset?.fields],
  );

  const onTypeChange = (t: ChartType) => {
    const charts = (form.getFieldValue('charts') as ChartItem[]) ?? [];
    const prev = charts[listIndex];
    if (!prev) return;
    const nextCharts = [...charts];
    nextCharts[listIndex] = {
      ...prev,
      chartType: t,
      config: remapChartConfigForTypeChange(prev.config, t),
    };
    form.setFieldsValue({ charts: nextCharts });
    onAfterPatch?.();
  };

  return (
    <>
      <Space wrap style={{ width: '100%' }}>
        <Form.Item name={chartFieldName(listIndex, 'title')} label="标题" style={{ minWidth: 200 }}>
          <Input placeholder="图表标题" />
        </Form.Item>
        <Form.Item name={chartFieldName(listIndex, 'chartType')} label="类型" rules={[{ required: true }]}>
          <Select style={{ width: 120 }} options={typeOptions} onChange={onTypeChange} />
        </Form.Item>
        <Form.Item
          name={chartFieldName(listIndex, 'datasetId')}
          label="数据集"
          rules={[{ required: true }]}
          style={{ minWidth: 220 }}
        >
          <Select options={datasetOptions} placeholder="选择数据集" />
        </Form.Item>
      </Space>

      {isTabularFamily(chartType) && (
        <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
          表格：无度量=明细多列；配置度量=按维度分组汇总（维度列可多个）。
        </Typography.Paragraph>
      )}

      {chartType === 'bar' && (
        <Form.Item
          name={chartFieldName(listIndex, 'config', 'barStyle', 'orientation')}
          label="柱/条方向"
          style={{ marginBottom: 8 }}
        >
          <Select
            allowClear
            placeholder="默认柱状（纵向）"
            options={[
              { value: 'vertical', label: '柱状图（纵向）' },
              { value: 'horizontal', label: '条形图（横向）' },
            ]}
            onChange={onAfterPatch}
          />
        </Form.Item>
      )}

      {chartType === 'pie' && (
        <Form.Item
          name={chartFieldName(listIndex, 'config', 'pieStyle', 'variant')}
          label="饼图类型"
          style={{ marginBottom: 8 }}
        >
          <Select
            allowClear
            placeholder="默认饼图"
            options={[
              { value: 'pie', label: '饼图' },
              { value: 'ring', label: '环图' },
            ]}
            onChange={onAfterPatch}
          />
        </Form.Item>
      )}

      {chartType === 'map' && (
        <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
          维度填省份名（如广东、北京市）或大区名（华东、华南等，以气泡展示）；度量填聚合数值。
        </Typography.Paragraph>
      )}

      {chartType === 'heatmap' && (
        <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
          维度 = X 轴分类，系列 = Y 轴分类，度量 = 色深数值。
        </Typography.Paragraph>
      )}

      {chartType === 'wordcloud' && (
        <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
          维度 = 词条，度量 = 词频/权重（决定字号）。
        </Typography.Paragraph>
      )}

      <ChartFieldBinder
        listIndex={listIndex}
        form={form}
        chartType={chartType}
        plugin={plugin}
        datasetId={datasetId}
        onAfterPatch={onAfterPatch}
      />

      {caps.showChartStyle && (
        <>
          <DesignerStylePanel
            listIndex={listIndex}
            form={form}
            chartType={chartType}
            onAfterPatch={onAfterPatch}
          />
          {caps.showChartMarks && (
            <DesignerChartMarksPanel listIndex={listIndex} form={form} onAfterPatch={onAfterPatch} />
          )}
        </>
      )}

      {caps.showPivotTotals && (
        <DesignerPivotTotalsPanel listIndex={listIndex} form={form} onAfterPatch={onAfterPatch} />
      )}

      {caps.showFormatRules && (
        <>
          {isTabularFamily(chartType) && (
            <DesignerTableSortPanel
              listIndex={listIndex}
              form={form}
              chartType={chartType}
              previewQuery={previewQuery}
              onAfterPatch={onAfterPatch}
            />
          )}
          <DesignerFormatRulesPanel
            listIndex={listIndex}
            form={form}
            chartType={chartType}
            previewQuery={previewQuery}
            onAfterPatch={onAfterPatch}
          />
        </>
      )}

      {chartType === 'kpi' && isMetricOnlyFamily(chartType) && (
        <>
          <Typography.Text type="secondary" style={{ display: 'block', marginTop: 8 }}>
            同环比按日/月/年粒度对比：环比=上一日/月/年，同比=去年同日/月/年（锚定服务器当前日期）
          </Typography.Text>
          <Space wrap align="baseline">
            <Form.Item
              name={chartFieldName(listIndex, 'config', 'kpiCompare', 'enabled')}
              valuePropName="checked"
            >
              <Checkbox onChange={onAfterPatch}>开启同环比</Checkbox>
            </Form.Item>
            <Form.Item
              name={chartFieldName(listIndex, 'config', 'kpiCompare', 'type')}
              label="类型"
              initialValue="yoy"
            >
              <Select
                style={{ width: 88 }}
                options={[
                  { value: 'yoy', label: '同比' },
                  { value: 'mom', label: '环比' },
                ]}
                onChange={onAfterPatch}
              />
            </Form.Item>
            {kpiCompareEnabled ? (
              <Form.Item
                name={chartFieldName(listIndex, 'config', 'kpiCompare', 'period')}
                label="对比粒度"
                initialValue="month"
              >
                <Select
                  style={{ width: 88 }}
                  options={[
                    { value: 'day', label: '日' },
                    { value: 'month', label: '月' },
                    { value: 'year', label: '年' },
                  ]}
                  onChange={onAfterPatch}
                />
              </Form.Item>
            ) : null}
            <Form.Item
              name={chartFieldName(listIndex, 'config', 'kpiCompare', 'dateField')}
              label="日期字段"
              rules={kpiCompareEnabled ? [{ required: true, message: '请选择日期字段' }] : undefined}
            >
              <Select
                allowClear
                showSearch
                placeholder={datasetId ? '选择日期字段' : '请先选择数据集'}
                style={{ minWidth: 180 }}
                options={dateFieldOptions}
                disabled={!datasetId || dateFieldOptions.length === 0}
                onChange={onAfterPatch}
                notFoundContent={
                  datasetId ? '当前数据集无日期类型字段' : '请先选择数据集'
                }
              />
            </Form.Item>
          </Space>
        </>
      )}

      {chartType === 'gauge' && isMetricOnlyFamily(chartType) && (
        <>
          <Typography.Text type="secondary">仪表盘刻度</Typography.Text>
          <Space wrap>
            <Form.Item name={chartFieldName(listIndex, 'config', 'gauge', 'min')} label="最小值">
              <Input type="number" style={{ width: 80 }} onBlur={onAfterPatch} />
            </Form.Item>
            <Form.Item name={chartFieldName(listIndex, 'config', 'gauge', 'max')} label="最大值">
              <Input type="number" style={{ width: 80 }} onBlur={onAfterPatch} />
            </Form.Item>
            <Form.Item name={chartFieldName(listIndex, 'config', 'gauge', 'unit')} label="单位">
              <Input style={{ width: 60 }} placeholder="%" onBlur={onAfterPatch} />
            </Form.Item>
          </Space>
        </>
      )}

      {chartType === 'progress' && isMetricOnlyFamily(chartType) && (
        <>
          <Typography.Text type="secondary">进度条</Typography.Text>
          <Form.Item name={chartFieldName(listIndex, 'config', 'progress', 'max')} label="目标值">
            <Input type="number" style={{ width: 100 }} onBlur={onAfterPatch} />
          </Form.Item>
        </>
      )}

      {chartType === 'combo' && isCartesianFamily(chartType) && (
        <>
          <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
            双轴系列（组合图）
          </Typography.Text>
          <Form.List name={chartFieldName(listIndex, 'config', 'comboSeries')}>
            {(fields, { add, remove }) => (
              <>
                {fields.map((f) => (
                  <Space key={f.key} align="baseline" style={{ display: 'flex', marginBottom: 8 }}>
                    <Form.Item name={[f.name, 'measureIndex']} label="度量序">
                      <Select
                        style={{ width: 72 }}
                        options={[0, 1, 2].map((i) => ({ value: i, label: String(i) }))}
                        onChange={onAfterPatch}
                      />
                    </Form.Item>
                    <Form.Item name={[f.name, 'seriesType']} label="类型">
                      <Select
                        style={{ width: 88 }}
                        options={[
                          { value: 'bar', label: '柱' },
                          { value: 'line', label: '线' },
                        ]}
                        onChange={onAfterPatch}
                      />
                    </Form.Item>
                    <Form.Item name={[f.name, 'yAxisIndex']} label="Y轴">
                      <Select
                        style={{ width: 72 }}
                        options={[
                          { value: 0, label: '左' },
                          { value: 1, label: '右' },
                        ]}
                        onChange={onAfterPatch}
                      />
                    </Form.Item>
                    <MinusCircleOutlined onClick={() => { remove(f.name); onAfterPatch?.(); }} />
                  </Space>
                ))}
                <Button
                  type="dashed"
                  size="small"
                  icon={<PlusOutlined />}
                  onClick={() => {
                    add({ measureIndex: fields.length, seriesType: 'bar', yAxisIndex: 0 });
                    onAfterPatch?.();
                  }}
                >
                  添加系列
                </Button>
              </>
            )}
          </Form.List>
        </>
      )}
    </>
  );
}
