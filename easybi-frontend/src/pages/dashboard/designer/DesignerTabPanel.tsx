import { Button, Input, Select, Typography } from 'antd';
import { useDashboardStore } from '../../../stores/useDashboardStore';
import type { TabConfig } from '../../../types/dashboard';

interface Props {
  widgetId: string;
  config: TabConfig;
}

export default function DesignerTabPanel({ widgetId, config }: Props) {
  const layoutConfig = useDashboardStore((s) => s.layoutConfig);
  const updateWidgetConfig = useDashboardStore((s) => s.updateWidgetConfig);
  const removeWidget = useDashboardStore((s) => s.removeWidget);
  const setTabActiveKey = useDashboardStore((s) => s.setTabActiveKey);
  const tabActiveKeys = useDashboardStore((s) => s.tabActiveKeys);

  const charts = useDashboardStore((s) => s.charts);

  const widgetOpts = layoutConfig.widgets
    .filter((w) => w.type === 'chart' && w.refId)
    .map((w) => {
      const chart = charts.find((c) => c.id === w.refId);
      return { value: w.id, label: chart?.title ?? w.id };
    });

  const patchTabs = (tabs: TabConfig['tabs']) => {
    updateWidgetConfig(widgetId, { tabs });
  };

  return (
    <div style={{ padding: 12 }}>
      <Typography.Title level={5}>Tab 容器</Typography.Title>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
        为每个页签指定要显示的图表组件（widget id）
      </Typography.Paragraph>
      {config.tabs.map((tab, idx) => (
        <div key={tab.key} style={{ marginBottom: 12, padding: 8, background: '#fafafa' }}>
          <Input
            size="small"
            value={tab.label}
            addonBefore={`页签 ${idx + 1}`}
            onChange={(e) => {
              const tabs = [...config.tabs];
              tabs[idx] = { ...tab, label: e.target.value };
              patchTabs(tabs);
            }}
            style={{ marginBottom: 6 }}
          />
          <Select
            mode="multiple"
            size="small"
            style={{ width: '100%' }}
            placeholder="选择图表组件"
            value={tab.widgetIds}
            options={widgetOpts}
            onChange={(ids) => {
              const tabs = [...config.tabs];
              tabs[idx] = { ...tab, widgetIds: ids };
              patchTabs(tabs);
            }}
          />
          <Button
            type="link"
            size="small"
            onClick={() => setTabActiveKey(widgetId, tab.key)}
            disabled={tabActiveKeys[widgetId] === tab.key}
          >
            预览此页签
          </Button>
        </div>
      ))}
      <Button danger size="small" onClick={() => removeWidget(widgetId)}>
        删除 Tab
      </Button>
    </div>
  );
}
