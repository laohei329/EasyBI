import { Button, Card, Typography } from 'antd';
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../../../api/queryKeys';
import { fetchDataset } from '../../../api/dataset';
import { chartTypeOptions } from '../../../plugins/charts/registry';
import type { ChartConfig, ChartType } from '../../../types/chart';
import type { FilterConfig } from '../../../types/dashboard';
import { COMPONENT_DRAG_MIME, type ComponentDropPayload } from '../../../utils/dashboardLayoutUtils';
import {
  buildChartButtonItems,
  buildFilterPresetsFromFields,
  pickPresetDimensionFields,
  pickPresetMeasureFields,
} from './componentPanelUtils';

interface Props {
  defaultDatasetId: string;
  canEdit?: boolean;
  onAddChart: (type: ChartType, datasetId: string, title?: string, configPatch?: Partial<ChartConfig>) => void;
  onAddFilter: (config: FilterConfig) => void;
  onAddText: (config?: { content?: string; fontSize?: number }) => void;
  onAddImage: () => void;
  onAddDivider: () => void;
  onAddWeb: () => void;
  onAddTab: () => void;
}

function startComponentDrag(e: React.DragEvent, payload: ComponentDropPayload) {
  e.dataTransfer.setData(COMPONENT_DRAG_MIME, JSON.stringify(payload));
  e.dataTransfer.effectAllowed = 'copy';
}

function DraggableButton({
  disabled,
  label,
  payload,
  onClick,
}: {
  disabled?: boolean;
  label: string;
  payload: ComponentDropPayload;
  onClick: () => void;
}) {
  return (
    <Button
      size="small"
      block
      disabled={disabled}
      draggable={!disabled}
      onDragStart={(e) => startComponentDrag(e, payload)}
      onClick={onClick}
    >
      {label}
    </Button>
  );
}

export default function ComponentPanel({
  defaultDatasetId,
  canEdit = true,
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
    enabled: canEdit && !!defaultDatasetId,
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
      <Typography.Text type="secondary" style={{ fontSize: 11 }}>
        拖到画布落点，或点击添加到末尾
      </Typography.Text>
      <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 8 }}>
        图表
      </Typography.Text>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
        {chartButtons.map((p) => (
          <DraggableButton
            key={p.key}
            label={p.label}
            disabled={!defaultDatasetId}
            payload={{
              kind: 'chart',
              chartType: p.type,
              datasetId: defaultDatasetId,
              label: p.label,
              configPatch: p.configPatch as Record<string, unknown>,
            }}
            onClick={() => onAddChart(p.type, defaultDatasetId, p.label, p.configPatch)}
          />
        ))}
      </div>
      <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 16 }}>
        筛选器
      </Typography.Text>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
        {filterPresets.map((p) => (
          <DraggableButton
            key={`${p.config.filterType}-${p.config.fieldName}-${p.config.rangeVariant ?? p.label}`}
            label={p.label}
            disabled={!defaultDatasetId}
            payload={{ kind: 'filter', filterConfig: p.config as unknown as Record<string, unknown> }}
            onClick={() => onAddFilter(p.config)}
          />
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
        <DraggableButton label="文本" payload={{ kind: 'text' }} onClick={() => onAddText()} />
        <DraggableButton label="图片" payload={{ kind: 'image' }} onClick={onAddImage} />
        <DraggableButton label="分割线" payload={{ kind: 'divider' }} onClick={onAddDivider} />
        <DraggableButton label="Web 页面" payload={{ kind: 'web' }} onClick={onAddWeb} />
        <DraggableButton label="Tab 页签" payload={{ kind: 'tab' }} onClick={onAddTab} />
      </div>
    </Card>
  );
}
