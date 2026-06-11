import { Button, Card, Typography } from 'antd';
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../../../api/queryKeys';
import { fetchDataset } from '../../../api/dataset';
import { chartTypeOptions } from '../../../plugins/charts/registry';
import type { ChartConfig, ChartType } from '../../../types/chart';
import type { FilterConfig } from '../../../types/dashboard';
import {
  buildChartButtonItems,
  buildFilterPresetsFromFields,
  pickPresetDimensionFields,
  pickPresetMeasureFields,
} from './componentPanelUtils';

interface Props {
  defaultDatasetId: string;
  onAddChart: (type: ChartType, datasetId: string, title?: string, configPatch?: Partial<ChartConfig>) => void;
  onAddFilter: (config: FilterConfig) => void;
  onAddText: (config?: { content?: string; fontSize?: number }) => void;
  onAddImage: () => void;
  onAddDivider: () => void;
  onAddWeb: () => void;
  onAddTab: () => void;
}

export default function ComponentPanel({
  defaultDatasetId,
  onAddChart,
  onAddFilter,
  onAddText,
  onAddImage,
  onAddDivider,
  onAddWeb,
  onAddTab,
}: Props) {
  const chartButtons = useMemo(
    () =>
      buildChartButtonItems(
        chartTypeOptions().map((option) => ({ type: option.value, label: option.label })),
      ),
    [],
  );

  const { data: dataset } = useQuery({
    queryKey: queryKeys.datasetFieldsPreset(defaultDatasetId),
    queryFn: () => fetchDataset(defaultDatasetId),
    enabled: !!defaultDatasetId,
  });

  const filterPresets = useMemo(
    () =>
      buildFilterPresetsFromFields(
        defaultDatasetId,
        pickPresetDimensionFields(dataset?.fields ?? []),
        pickPresetMeasureFields(dataset?.fields ?? []),
      ),
    [defaultDatasetId, dataset?.fields],
  );

  return (
    <Card title="组件" size="small" style={{ height: '100%' }}>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        图表
      </Typography.Text>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
        {chartButtons.map((p) => (
          <Button
            key={p.key}
            size="small"
            block
            disabled={!defaultDatasetId}
            onClick={() => onAddChart(p.type, defaultDatasetId, p.label, p.configPatch)}
          >
            {p.label}
          </Button>
        ))}
      </div>
      <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 16 }}>
        筛选器
      </Typography.Text>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
        {filterPresets.map((p) => (
          <Button
            key={`${p.config.filterType}-${p.config.fieldName}-${p.config.rangeVariant ?? p.label}`}
            size="small"
            block
            disabled={!defaultDatasetId}
            onClick={() => onAddFilter(p.config)}
          >
            {p.label}
          </Button>
        ))}
        {!defaultDatasetId && (
          <Typography.Text type="secondary" style={{ fontSize: 11 }}>
            请先添加图表并选择数据集
          </Typography.Text>
        )}
        {defaultDatasetId && filterPresets.length === 0 && (
          <Typography.Text type="secondary" style={{ fontSize: 11 }}>
            数据集中暂无维度字段可用于筛选预设
          </Typography.Text>
        )}
      </div>
      <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 16 }}>
        其他
      </Typography.Text>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
        <Button size="small" block onClick={() => onAddText()}>
          文本
        </Button>
        <Button size="small" block onClick={onAddImage}>
          图片
        </Button>
        <Button size="small" block onClick={onAddDivider}>
          分割线
        </Button>
        <Button size="small" block onClick={onAddWeb}>
          Web 页面
        </Button>
        <Button size="small" block onClick={onAddTab}>
          Tab 页签
        </Button>
      </div>
    </Card>
  );
}
