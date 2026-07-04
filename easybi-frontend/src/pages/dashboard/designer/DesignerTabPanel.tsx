import { Button, Input, List, Typography } from 'antd';
import { useDashboardStore } from '../../../stores/useDashboardStore';
import type { TabConfig } from '../../../types/dashboard';

interface Props {
  widgetId: string;
  config: TabConfig;
}

export default function DesignerTabPanel({ widgetId, config }: Props) {
  const charts = useDashboardStore((s) => s.charts);
  const updateWidgetConfig = useDashboardStore((s) => s.updateWidgetConfig);
  const removeWidget = useDashboardStore((s) => s.removeWidget);
  const setTabActiveKey = useDashboardStore((s) => s.setTabActiveKey);
  const tabActiveKeys = useDashboardStore((s) => s.tabActiveKeys);

  const patchTabs = (tabs: TabConfig['tabs']) => {
    updateWidgetConfig(widgetId, { tabs });
  };

  const resolveChildLabel = (child: { id: string; type: string; refId?: string }) => {
    if (child.type === 'chart' && child.refId) {
      const chart = charts.find((c) => c.id === child.refId);
      return chart?.title ?? child.refId;
    }
    return `${child.type} · ${child.id.slice(0, 8)}`;
  };

  return (
    <div style={{ padding: 12 }}>
      <Typography.Title level={5}>Tab 容器</Typography.Title>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
        每个页签拥有独立子画布。在 Tab 内拖放组件进行布局；下方列表为当前页签内组件（只读摘要）。
      </Typography.Paragraph>
      {config.tabs.map((tab, idx) => (
        <div key={tab.key} style={{ marginBottom: 12, padding: 8, background: '#fafafa', borderRadius: 6 }}>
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
          <Typography.Text type="secondary" style={{ fontSize: 11, display: 'block', marginBottom: 4 }}>
            子组件（{(tab.widgets ?? []).length}）
          </Typography.Text>
          <List
            size="small"
            bordered
            dataSource={tab.widgets ?? []}
            locale={{ emptyText: '暂无组件，请切换到该页签后在画布内拖入' }}
            renderItem={(child) => (
              <List.Item style={{ padding: '4px 8px', fontSize: 12 }}>
                {resolveChildLabel(child)}
              </List.Item>
            )}
            style={{ marginBottom: 6, maxHeight: 120, overflow: 'auto' }}
          />
          <Button
            type="link"
            size="small"
            onClick={() => setTabActiveKey(widgetId, tab.key)}
            disabled={tabActiveKeys[widgetId] === tab.key}
          >
            切换到该页签编辑
          </Button>
        </div>
      ))}
      <Button danger size="small" onClick={() => removeWidget(widgetId)}>
        删除 Tab
      </Button>
    </div>
  );
}
