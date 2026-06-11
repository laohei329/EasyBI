import { ColorPicker, Input, Typography } from 'antd';
import { useDashboardStore } from '../../../stores/useDashboardStore';
import { DEFAULT_DASHBOARD_THEME } from '../../../utils/dashboardTheme';

export default function DesignerThemePanel() {
  const themeConfig = useDashboardStore((s) => s.themeConfig);
  const layoutConfig = useDashboardStore((s) => s.layoutConfig);
  const setThemeConfig = useDashboardStore((s) => s.setThemeConfig);
  const setLayoutBackground = useDashboardStore((s) => s.setLayoutBackground);

  return (
    <div style={{ padding: 4 }}>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
        主题写入 <code>theme_config</code>；栅格区背景写入 <code>layout_config.background</code>，保存仪表盘后生效。
      </Typography.Paragraph>

      <Typography.Text>主题色</Typography.Text>
      <div style={{ marginBottom: 12, marginTop: 4 }}>
        <ColorPicker
          value={themeConfig.primaryColor ?? DEFAULT_DASHBOARD_THEME.primaryColor}
          onChange={(c) => setThemeConfig({ primaryColor: c.toHexString() })}
        />
      </div>

      <Typography.Text>画布外围背景</Typography.Text>
      <div style={{ marginBottom: 12, marginTop: 4 }}>
        <ColorPicker
          value={themeConfig.canvasBackground ?? DEFAULT_DASHBOARD_THEME.canvasBackground}
          onChange={(c) => setThemeConfig({ canvasBackground: c.toHexString() })}
        />
      </div>

      <Typography.Text>栅格区背景</Typography.Text>
      <Input
        style={{ marginTop: 4, marginBottom: 12 }}
        value={layoutConfig.background ?? '#f5f5f5'}
        placeholder="#f5f5f5"
        onChange={(e) => setLayoutBackground(e.target.value)}
      />

      <Typography.Text>卡片背景（可选）</Typography.Text>
      <Input
        style={{ marginTop: 4 }}
        value={themeConfig.cardBackground ?? ''}
        placeholder="留空使用默认白底"
        onChange={(e) => setThemeConfig({ cardBackground: e.target.value || undefined })}
      />
    </div>
  );
}
