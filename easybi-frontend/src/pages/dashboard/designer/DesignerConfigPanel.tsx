import { Button, Space, Typography, message } from 'antd';
import { useMemo } from 'react';
import DesignerChartForm from './DesignerChartForm';
import { useDashboardStore } from '../../../stores/useDashboardStore';
import type { ChartQueryResult } from '../../../types/chart';
import DesignerTabPanel from './DesignerTabPanel';
import DesignerTextPanel from './DesignerTextPanel';
import DesignerFilterPanel from './DesignerFilterPanel';
import DesignerLinkagePanel from './DesignerLinkagePanel';
import DesignerInteractionPanel from './DesignerInteractionPanel';
import DesignerImagePanel from './DesignerImagePanel';
import DesignerDividerPanel from './DesignerDividerPanel';
import DesignerWebPanel from './DesignerWebPanel';
import ConfigPanelShell from './ConfigPanelShell';
import DesignerFreeLayoutPanel from './DesignerFreeLayoutPanel';
import {
  parseDividerConfig,
  parseFilterConfig,
  parseImageConfig,
  parseTabConfig,
  parseTextConfig,
  parseWebConfig,
} from '../../../utils/widgetConfig';
import { resolveChartTypeLabel } from '../../../plugins/charts/registry';
import { resolveEditorCapabilities } from './chartEditorCapabilities';
import { resolveChartType } from './designerChartConfig';
import { resolveChart, resolveConfigPanelView } from './designerConfigPanelUtils';
import { findLayoutWidget } from '../../../utils/dashboardLayoutUtils';

interface Props {
  datasetOptions: { value: string; label: string }[];
  queryMap: Map<string, ChartQueryResult>;
  batchLoading?: boolean;
  onOpenPreview?: () => void;
  previewDrawerOpen?: boolean;
  canEdit?: boolean;
}

export default function DesignerConfigPanel({
  datasetOptions,
  queryMap,
  onOpenPreview,
  previewDrawerOpen,
  canEdit = true,
}: Props) {
  const selectedWidgetId = useDashboardStore((s) => s.selectedWidgetId);
  const configWidgetId = useDashboardStore((s) => s.configWidgetId);
  const openWidgetConfig = useDashboardStore((s) => s.openWidgetConfig);
  const layoutConfig = useDashboardStore((s) => s.layoutConfig);
  const charts = useDashboardStore((s) => s.charts);
  const updateChart = useDashboardStore((s) => s.updateChart);
  const removeWidget = useDashboardStore((s) => s.removeWidget);
  const selectWidget = useDashboardStore((s) => s.selectWidget);

  const finishConfig = () => {
    selectWidget(null);
    message.success('配置已应用');
  };

  const panelView = useMemo(
    () => resolveConfigPanelView(configWidgetId, layoutConfig, charts),
    [configWidgetId, layoutConfig, charts],
  );
  const widget = configWidgetId ? findLayoutWidget(layoutConfig, configWidgetId) : undefined;
  const resolved = useMemo(
    () => resolveChart(configWidgetId, layoutConfig, charts),
    [configWidgetId, layoutConfig, charts],
  );
  const chart = useMemo(
    () => (resolved ? charts.find((c) => c.id === resolved.id) ?? resolved : undefined),
    [resolved, charts],
  );

  const previewData = chart ? queryMap.get(chart.id) : undefined;

  if (panelView.kind === 'none' || !widget) {
    return (
      <div>
        <DesignerFreeLayoutPanel />
        <div style={{ padding: 16 }}>
          {selectedWidgetId ? (
            <>
              <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
                已选中组件。双击组件或点击工具栏「配置」进入编辑，单击仅用于拖拽与布局。
              </Typography.Text>
              <Button type="primary" size="small" onClick={() => openWidgetConfig(selectedWidgetId)}>
                配置选中组件
              </Button>
            </>
          ) : (
            <Typography.Text type="secondary">选中画布上的组件后，双击或点击「配置」进行编辑</Typography.Text>
          )}
        </div>
      </div>
    );
  }

  if (panelView.kind === 'tab') {
    return (
      <ConfigPanelShell onDone={finishConfig}>
        <DesignerTabPanel widgetId={widget.id} config={parseTabConfig(widget.config)} />
      </ConfigPanelShell>
    );
  }

  if (panelView.kind === 'text') {
    return (
      <ConfigPanelShell onDone={finishConfig}>
        <DesignerTextPanel widgetId={widget.id} config={parseTextConfig(widget.config)} />
      </ConfigPanelShell>
    );
  }

  if (panelView.kind === 'filter') {
    return (
      <ConfigPanelShell onDone={finishConfig}>
        <DesignerFilterPanel
          widgetId={widget.id}
          config={parseFilterConfig(widget.config)}
          datasetOptions={datasetOptions}
          canEdit={canEdit}
        />
      </ConfigPanelShell>
    );
  }

  if (panelView.kind === 'image') {
    return (
      <ConfigPanelShell onDone={finishConfig}>
        <DesignerImagePanel widgetId={widget.id} config={parseImageConfig(widget.config)} />
      </ConfigPanelShell>
    );
  }

  if (panelView.kind === 'divider') {
    return (
      <ConfigPanelShell onDone={finishConfig}>
        <DesignerDividerPanel widgetId={widget.id} config={parseDividerConfig(widget.config)} />
      </ConfigPanelShell>
    );
  }

  if (panelView.kind === 'web') {
    return (
      <ConfigPanelShell onDone={finishConfig}>
        <DesignerWebPanel widgetId={widget.id} config={parseWebConfig(widget.config)} />
      </ConfigPanelShell>
    );
  }

  if (panelView.kind === 'chart_orphan') {
    return (
      <div style={{ padding: 16 }}>
        <Typography.Paragraph type="danger" style={{ marginBottom: 12 }}>
          该占位未绑定图表（多为测试或删除图表后的残留）。
        </Typography.Paragraph>
        <Space>
          <Button
            danger
            onClick={() => {
              removeWidget(widget.id);
              selectWidget(null);
              message.success('已删除占位组件');
            }}
          >
            删除占位
          </Button>
          <Button type="link" onClick={() => selectWidget(null)}>
            取消选中
          </Button>
        </Space>
      </div>
    );
  }

  if (panelView.kind === 'unresolved' || !chart) {
    return (
      <div style={{ padding: 16 }}>
        <Typography.Text type="secondary">无法解析该组件配置</Typography.Text>
      </div>
    );
  }

  const chartType = resolveChartType(chart);
  const pluginLabel = resolveChartTypeLabel(chartType, chart.config);
  const caps = resolveEditorCapabilities(chartType);

  return (
    <ConfigPanelShell onDone={finishConfig}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Typography.Title level={5} style={{ marginTop: 0, marginBottom: 0 }}>
          图表配置
          <Typography.Text type="secondary" style={{ fontSize: 12, marginLeft: 8 }}>
            {chart.title}（{pluginLabel}）
          </Typography.Text>
        </Typography.Title>
        {onOpenPreview && !previewDrawerOpen && (
          <Button size="small" type="link" onClick={onOpenPreview}>
            打开预览
          </Button>
        )}
      </div>
      <DesignerChartForm
        key={`${chart.id}-${configWidgetId}`}
        chart={chart}
        selectionKey={configWidgetId ?? ''}
        datasetOptions={datasetOptions}
        previewQuery={previewData}
        canEdit={canEdit}
        onChartChange={(patch) => updateChart(chart.id, patch)}
      />

      {caps.showLinkage && (
        <DesignerLinkagePanel
          widgetId={widget.id}
          chart={chart}
          linkageOutput={widget.linkageOutput}
          linkageScope={widget.linkageScope}
          canEdit={canEdit}
        />
      )}

      {caps.showInteraction && <DesignerInteractionPanel chart={chart} canEdit={canEdit} />}

      <Button danger size="small" style={{ marginTop: 16 }} onClick={() => removeWidget(widget.id)}>
        删除图表
      </Button>
    </ConfigPanelShell>
  );
}
