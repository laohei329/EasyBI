import { Button, Input, Select, Typography } from 'antd';
import { useDashboardStore } from '../../../stores/useDashboardStore';
import type { DividerConfig } from '../../../types/dashboard';

interface Props {
  widgetId: string;
  config: DividerConfig;
}

export default function DesignerDividerPanel({ widgetId, config }: Props) {
  const updateWidgetConfig = useDashboardStore((s) => s.updateWidgetConfig);
  const removeWidget = useDashboardStore((s) => s.removeWidget);
  const patch = (p: Partial<DividerConfig>) => updateWidgetConfig(widgetId, { ...config, ...p });

  return (
    <div style={{ padding: 12 }}>
      <Typography.Title level={5}>分割线</Typography.Title>
      <Select
        style={{ width: '100%', marginBottom: 8 }}
        value={config.orientation ?? 'horizontal'}
        onChange={(v) => patch({ orientation: v })}
        options={[
          { value: 'horizontal', label: '横向' },
          { value: 'vertical', label: '纵向' },
        ]}
      />
      <Input
        placeholder="颜色（如 #d9d9d9）"
        value={config.color}
        onChange={(e) => patch({ color: e.target.value })}
        style={{ marginBottom: 8 }}
      />
      <Button danger size="small" onClick={() => removeWidget(widgetId)}>
        删除
      </Button>
    </div>
  );
}
