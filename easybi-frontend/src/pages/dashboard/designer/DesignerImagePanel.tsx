import { Button, Input, Select, Typography } from 'antd';
import { useDashboardStore } from '../../../stores/useDashboardStore';
import type { ImageConfig } from '../../../types/dashboard';
import { validateExternalUrl } from '../../../utils/webUrl';

interface Props {
  widgetId: string;
  config: ImageConfig;
}

export default function DesignerImagePanel({ widgetId, config }: Props) {
  const updateWidgetConfig = useDashboardStore((s) => s.updateWidgetConfig);
  const removeWidget = useDashboardStore((s) => s.removeWidget);
  const patch = (p: Partial<ImageConfig>) => updateWidgetConfig(widgetId, { ...config, ...p });
  const urlError = config.url ? validateExternalUrl(config.url, '图片 URL') : null;

  return (
    <div style={{ padding: 12 }}>
      <Typography.Title level={5}>图片组件</Typography.Title>
      <Input
        placeholder="图片 URL"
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
        placeholder="替代文字"
        value={config.alt}
        onChange={(e) => patch({ alt: e.target.value })}
        style={{ marginBottom: 8 }}
      />
      <Select
        style={{ width: '100%', marginBottom: 8 }}
        value={config.objectFit ?? 'contain'}
        onChange={(v) => patch({ objectFit: v })}
        options={[
          { value: 'contain', label: '适应' },
          { value: 'cover', label: '裁剪填充' },
          { value: 'fill', label: '拉伸' },
        ]}
      />
      <Button danger size="small" onClick={() => removeWidget(widgetId)}>
        删除
      </Button>
    </div>
  );
}
