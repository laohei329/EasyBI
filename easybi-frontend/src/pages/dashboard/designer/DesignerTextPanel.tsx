import { Button, Input, InputNumber, Select, Typography } from 'antd';
import { useDashboardStore } from '../../../stores/useDashboardStore';
import type { TextConfig } from '../../../types/dashboard';

interface Props {
  widgetId: string;
  config: TextConfig;
}

export default function DesignerTextPanel({ widgetId, config }: Props) {
  const updateWidgetConfig = useDashboardStore((s) => s.updateWidgetConfig);
  const removeWidget = useDashboardStore((s) => s.removeWidget);

  const patch = (p: Partial<TextConfig>) => updateWidgetConfig(widgetId, { ...config, ...p });

  return (
    <div style={{ padding: 12 }}>
      <Typography.Title level={5}>文本组件</Typography.Title>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
        帆软「文本」：说明、标题等静态内容
      </Typography.Paragraph>
      <Input.TextArea
        rows={4}
        value={config.content}
        placeholder="输入文本"
        onChange={(e) => patch({ content: e.target.value })}
        style={{ marginBottom: 8 }}
      />
      <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
        <InputNumber
          min={10}
          max={32}
          value={config.fontSize ?? 14}
          onChange={(v) => patch({ fontSize: v ?? 14 })}
          addonBefore="字号"
        />
        <Select
          style={{ width: 100 }}
          value={config.align ?? 'left'}
          onChange={(v) => patch({ align: v })}
          options={[
            { value: 'left', label: '左' },
            { value: 'center', label: '中' },
            { value: 'right', label: '右' },
          ]}
        />
      </div>
      <Button danger size="small" onClick={() => removeWidget(widgetId)}>
        删除
      </Button>
    </div>
  );
}
