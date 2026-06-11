import { Button, Input, Typography } from 'antd';
import { useDashboardStore } from '../../../stores/useDashboardStore';
import type { WebConfig } from '../../../types/dashboard';
import { validateExternalUrl } from '../../../utils/webUrl';

interface Props {
  widgetId: string;
  config: WebConfig;
}

export default function DesignerWebPanel({ widgetId, config }: Props) {
  const updateWidgetConfig = useDashboardStore((s) => s.updateWidgetConfig);
  const removeWidget = useDashboardStore((s) => s.removeWidget);
  const patch = (p: Partial<WebConfig>) => updateWidgetConfig(widgetId, { ...config, ...p });

  const urlError = config.url ? validateExternalUrl(config.url, 'URL') : null;

  return (
    <div style={{ padding: 12 }}>
      <Typography.Title level={5}>Web 组件</Typography.Title>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
        嵌入外部网页（iframe），仅支持 http/https 链接。
      </Typography.Paragraph>
      <Input
        placeholder="https://example.com/dashboard"
        value={config.url}
        onChange={(e) => patch({ url: e.target.value })}
        style={{ marginBottom: 8 }}
      />
      {urlError && (
        <Typography.Text type="danger" style={{ fontSize: 12, display: 'block', marginBottom: 8 }}>
          {urlError}
        </Typography.Text>
      )}
      <Input
        placeholder="标题（可选）"
        value={config.title}
        onChange={(e) => patch({ title: e.target.value })}
        style={{ marginBottom: 8 }}
      />
      <Button danger size="small" onClick={() => removeWidget(widgetId)}>
        删除
      </Button>
    </div>
  );
}
