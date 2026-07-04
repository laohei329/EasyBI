import { ColorPicker, Input, Radio, Switch, Typography } from 'antd';
import { useDashboardStore } from '../../../stores/useDashboardStore';
import { DEFAULT_DASHBOARD_THEME } from '../../../utils/dashboardTheme';

interface Props {
  canvasGridWidth?: number;
}

export default function DesignerThemePanel({ canvasGridWidth }: Props) {
  const themeConfig = useDashboardStore((s) => s.themeConfig);
  const layoutConfig = useDashboardStore((s) => s.layoutConfig);
  const layoutMode = useDashboardStore((s) => s.layoutMode);
  const snapEnabled = useDashboardStore((s) => s.snapEnabled);
  const setThemeConfig = useDashboardStore((s) => s.setThemeConfig);
  const setLayoutBackground = useDashboardStore((s) => s.setLayoutBackground);
  const setGridCompactType = useDashboardStore((s) => s.setGridCompactType);
  const setShowGridLines = useDashboardStore((s) => s.setShowGridLines);
  const setLayoutMode = useDashboardStore((s) => s.setLayoutMode);
  const setSnapEnabled = useDashboardStore((s) => s.setSnapEnabled);
  const setPositionMode = useDashboardStore((s) => s.setPositionMode);
  const setFreeMoveUnit = useDashboardStore((s) => s.setFreeMoveUnit);
  const setFreeDesignHeight = useDashboardStore((s) => s.setFreeDesignHeight);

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
        style={{ marginTop: 4, marginBottom: 16 }}
        value={themeConfig.cardBackground ?? ''}
        placeholder="留空使用默认白底"
        onChange={(e) => setThemeConfig({ cardBackground: e.target.value || undefined })}
      />

      <Typography.Title level={5} style={{ marginTop: 8 }}>
        布局
      </Typography.Title>
      <Typography.Text>定位模式</Typography.Text>
      <Radio.Group
        style={{ display: 'block', margin: '8px 0 12px' }}
        value={layoutConfig.positionMode ?? 'grid'}
        onChange={(e) => {
          const mode = e.target.value as 'grid' | 'free';
          setPositionMode(mode, canvasGridWidth ?? layoutConfig.grid?.designWidth);
        }}
        options={[
          { label: '栅格布局', value: 'grid' },
          { label: '自由布局', value: 'free' },
        ]}
      />
      {(layoutConfig.positionMode ?? 'grid') === 'free' && (
        <>
          <Typography.Text>移动步进（px）</Typography.Text>
          <Input
            type="number"
            min={1}
            max={50}
            style={{ marginTop: 4, marginBottom: 8, width: 88 }}
            value={layoutConfig.grid?.moveUnit ?? 5}
            onChange={(e) => setFreeMoveUnit(Number(e.target.value) || 5)}
          />
          <Typography.Text>设计视口高度（px）</Typography.Text>
          <Input
            type="number"
            min={200}
            max={2000}
            style={{ marginTop: 4, marginBottom: 8, width: 88 }}
            value={layoutConfig.grid?.designHeight ?? 600}
            onChange={(e) => setFreeDesignHeight(Number(e.target.value) || 600)}
          />
          <Typography.Paragraph type="secondary" style={{ fontSize: 11, marginBottom: 12 }}>
            底对齐/垂直居中以此高度为参考（非全画布滚动高度）。拖拽按步进吸附，Ctrl/Cmd 1px 微调；Ctrl+] 置顶、Ctrl+[ 置底。
          </Typography.Paragraph>
        </>
      )}
      {(layoutConfig.positionMode ?? 'grid') === 'grid' && (
        <>
          <Typography.Text>紧凑模式</Typography.Text>
          <Radio.Group
            style={{ display: 'block', margin: '8px 0 12px' }}
            value={
              layoutConfig.grid?.compactType === null
                ? 'free'
                : (layoutConfig.grid?.compactType ?? 'vertical')
            }
            onChange={(e) => {
              const v = e.target.value;
              setGridCompactType(v === 'free' ? null : (v as 'vertical' | 'horizontal'));
            }}
            options={[
              { label: '纵向紧凑', value: 'vertical' },
              { label: '横向紧凑', value: 'horizontal' },
              { label: '不紧凑', value: 'free' },
            ]}
          />
        </>
      )}
      {(layoutConfig.positionMode ?? 'grid') === 'grid' && (
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <Typography.Text>对齐吸附</Typography.Text>
          <Switch checked={snapEnabled} onChange={setSnapEnabled} size="small" />
        </div>
      )}
      {(layoutConfig.positionMode ?? 'grid') === 'free' && (
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <Typography.Text>对齐吸附</Typography.Text>
          <Switch checked={snapEnabled} onChange={setSnapEnabled} size="small" />
        </div>
      )}
      {(layoutConfig.positionMode ?? 'grid') === 'grid' && (
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <Typography.Text>栅格参考线</Typography.Text>
          <Switch
            checked={!!layoutConfig.grid?.showGridLines}
            onChange={setShowGridLines}
            size="small"
          />
        </div>
      )}
      {(layoutConfig.positionMode ?? 'grid') === 'free' && (
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <Typography.Text>像素网格（20px）</Typography.Text>
          <Switch
            checked={!!layoutConfig.grid?.showGridLines}
            onChange={setShowGridLines}
            size="small"
          />
        </div>
      )}
      <Typography.Text>编辑布局</Typography.Text>
      <Radio.Group
        style={{ display: 'block', marginTop: 8 }}
        value={layoutMode}
        onChange={(e) => setLayoutMode(e.target.value)}
        options={[
          { label: '桌面端', value: 'desktop' },
          { label: '移动端', value: 'mobile' },
        ]}
      />
      {layoutMode === 'mobile' && (
        <Typography.Paragraph type="secondary" style={{ fontSize: 11, marginTop: 8 }}>
          移动端使用独立 widgets 列表；首次切换请从桌面复制或拖入组件。
        </Typography.Paragraph>
      )}
    </div>
  );
}
