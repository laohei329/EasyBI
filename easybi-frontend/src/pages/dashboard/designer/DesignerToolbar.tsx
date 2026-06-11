import { BgColorsOutlined } from '@ant-design/icons';
import { Button, Drawer, Input, Space, Typography } from 'antd';
import { useState } from 'react';
import DesignerThemePanel from './DesignerThemePanel';
import DesignerVersionHistoryDrawer from './DesignerVersionHistoryDrawer';
import { useNavigate } from 'react-router-dom';
import { useDashboardStore } from '../../../stores/useDashboardStore';
import CategorySelect from '../../../components/CategorySelect';

interface Props {
  dashboardId: string;
  saving: boolean;
  onSave: () => void;
  categoryId?: string;
  onCategoryChange?: (id: string | undefined) => void;
  chartPreviewAvailable?: boolean;
  chartPreviewOpen?: boolean;
  onToggleChartPreview?: () => void;
}

export default function DesignerToolbar({
  dashboardId,
  saving,
  onSave,
  categoryId,
  onCategoryChange,
  chartPreviewAvailable,
  chartPreviewOpen,
  onToggleChartPreview,
}: Props) {
  const navigate = useNavigate();
  const [themeOpen, setThemeOpen] = useState(false);
  const name = useDashboardStore((s) => s.name);
  const description = useDashboardStore((s) => s.description);
  const version = useDashboardStore((s) => s.version);
  const dirty = useDashboardStore((s) => s.dirty);
  const setMeta = useDashboardStore((s) => s.setMeta);
  const undo = useDashboardStore((s) => s.undo);
  const redo = useDashboardStore((s) => s.redo);
  const canUndo = useDashboardStore((s) => s.canUndo);
  const canRedo = useDashboardStore((s) => s.canRedo);
  const linkageFilter = useDashboardStore((s) => s.linkageFilter);
  const clearLinkage = useDashboardStore((s) => s.clearLinkage);
  const clearAllFilters = useDashboardStore((s) => s.clearAllFilters);
  const selectedWidgetId = useDashboardStore((s) => s.selectedWidgetId);
  const configWidgetId = useDashboardStore((s) => s.configWidgetId);
  const openWidgetConfig = useDashboardStore((s) => s.openWidgetConfig);
  const globalFilters = useDashboardStore((s) => s.globalFilters);
  const hasActiveFilters = globalFilters.some(
    (f) => f.value?.trim() || f.valueTo?.trim() || (f.values?.length ?? 0) > 0,
  );

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 8,
        alignItems: 'center',
        marginBottom: 12,
        padding: '8px 12px',
        background: '#fff',
        borderRadius: 8,
        border: '1px solid #f0f0f0',
      }}
    >
      <Input
        value={name}
        onChange={(e) => setMeta(e.target.value, description)}
        style={{ width: 200 }}
        placeholder="仪表盘名称"
      />
      {onCategoryChange && (
        <CategorySelect
          categoryType="dashboard"
          value={categoryId}
          onChange={onCategoryChange}
          placeholder="分类"
        />
      )}
      <Typography.Text type="secondary">v{version}{dirty ? ' · 未保存' : ''}</Typography.Text>
      <Space>
        <Button
          size="small"
          type="primary"
          disabled={!selectedWidgetId}
          onClick={() => selectedWidgetId && openWidgetConfig(selectedWidgetId)}
        >
          配置{configWidgetId ? '中' : ''}
        </Button>
        <Button
          size="small"
          disabled={!chartPreviewAvailable}
          type={chartPreviewOpen ? 'primary' : 'default'}
          onClick={onToggleChartPreview}
        >
          实时预览
        </Button>
        <Button size="small" disabled={!canUndo()} onClick={undo}>
          撤销
        </Button>
        <Button size="small" disabled={!canRedo()} onClick={redo}>
          重做
        </Button>
        <Button size="small" icon={<BgColorsOutlined />} onClick={() => setThemeOpen(true)}>
          主题
        </Button>
        <Button type="primary" size="small" loading={saving} onClick={onSave} data-testid="designer-save-btn">
          保存
        </Button>
        <DesignerVersionHistoryDrawer dashboardId={dashboardId} />
        <Drawer title="仪表盘主题与背景" open={themeOpen} onClose={() => setThemeOpen(false)} width={320}>
          <DesignerThemePanel />
        </Drawer>
        {linkageFilter && (
          <Button size="small" onClick={clearLinkage}>
            清除联动
          </Button>
        )}
        {hasActiveFilters && (
          <Button size="small" onClick={clearAllFilters}>
            重置筛选
          </Button>
        )}
        <Button size="small" onClick={() => navigate(`/dashboards/${dashboardId}`)}>
          预览
        </Button>
        <Button size="small" onClick={() => navigate('/dashboards')}>
          列表
        </Button>
      </Space>
    </div>
  );
}
