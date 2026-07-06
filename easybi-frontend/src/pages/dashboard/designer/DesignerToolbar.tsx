import {
  AlignCenterOutlined,
  AlignLeftOutlined,
  BgColorsOutlined,
  ColumnHeightOutlined,
  ColumnWidthOutlined,
} from '@ant-design/icons';
import { Button, Drawer, Dropdown, Input, Space, Tooltip, Typography } from 'antd';
import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  buildFreeAlignMenu,
  getAlignSelectionContext,
  QUICK_ALIGN_BY_LAYOUT,
  type SelectionLayoutHint,
} from '../../../utils/freeAlignConfig';
import DesignerThemePanel from './DesignerThemePanel';
import DesignerVersionHistoryDrawer from './DesignerVersionHistoryDrawer';
import { useNavigate } from 'react-router-dom';
import { fetchDashboard } from '../../../api/dashboard';
import { useDashboardStore } from '../../../stores/useDashboardStore';

interface Props {
  dashboardId: string;
  saving: boolean;
  onSave: () => void;
  showVersionHistory?: boolean;
  chartPreviewAvailable?: boolean;
  chartPreviewOpen?: boolean;
  onToggleChartPreview?: () => void;
  canvasGridWidth?: number;
}

export default function DesignerToolbar({
  dashboardId,
  saving,
  onSave,
  showVersionHistory,
  chartPreviewAvailable,
  chartPreviewOpen,
  onToggleChartPreview,
  canvasGridWidth,
}: Props) {
  const navigate = useNavigate();
  const [themeOpen, setThemeOpen] = useState(false);
  const {
    name,
    description,
    version,
    dirty,
    layoutDirty,
    setMeta,
    undo,
    redo,
    canUndo,
    canRedo,
    linkageFilter,
    clearLinkage,
    clearAllFilters,
    selectedWidgetId,
    configWidgetId,
    openWidgetConfig,
    copySelectedWidgets,
    pasteWidgets,
    reorderSelectedWidgetsZ,
    alignSelectedWidgetsFree,
    groupSelectedWidgets,
    layoutConfig,
    layoutMode,
    selectedWidgetIds,
    widgetClipboard,
    remoteLayoutConflict,
    dismissRemoteLayoutConflict,
    layoutPatchBlocked,
    pullRemoteLayoutAfterConflict,
    globalFilters,
  } = useDashboardStore(
    useShallow((s) => ({
      name: s.name,
      description: s.description,
      version: s.version,
      dirty: s.dirty,
      layoutDirty: s.layoutDirty,
      setMeta: s.setMeta,
      undo: s.undo,
      redo: s.redo,
      canUndo: s.canUndo,
      canRedo: s.canRedo,
      linkageFilter: s.linkageFilter,
      clearLinkage: s.clearLinkage,
      clearAllFilters: s.clearAllFilters,
      selectedWidgetId: s.selectedWidgetId,
      configWidgetId: s.configWidgetId,
      openWidgetConfig: s.openWidgetConfig,
      copySelectedWidgets: s.copySelectedWidgets,
      pasteWidgets: s.pasteWidgets,
      reorderSelectedWidgetsZ: s.reorderSelectedWidgetsZ,
      alignSelectedWidgetsFree: s.alignSelectedWidgetsFree,
      groupSelectedWidgets: s.groupSelectedWidgets,
      layoutConfig: s.layoutConfig,
      layoutMode: s.layoutMode,
      selectedWidgetIds: s.selectedWidgetIds,
      widgetClipboard: s.widgetClipboard,
      remoteLayoutConflict: s.remoteLayoutConflict,
      dismissRemoteLayoutConflict: s.dismissRemoteLayoutConflict,
      layoutPatchBlocked: s.layoutPatchBlocked,
      pullRemoteLayoutAfterConflict: s.pullRemoteLayoutAfterConflict,
      globalFilters: s.globalFilters,
    })),
  );
  const freeLayout = (layoutConfig.positionMode ?? 'grid') === 'free';
  const hasSelection = !!(selectedWidgetId || selectedWidgetIds.length);
  const align = (action: Parameters<typeof alignSelectedWidgetsFree>[0]) =>
    () => alignSelectedWidgetsFree(action, canvasGridWidth);

  const alignContext = useMemo(
    () => getAlignSelectionContext(layoutConfig, selectedWidgetIds, layoutMode),
    [layoutConfig, selectedWidgetIds, layoutMode],
  );
  const layoutHint: SelectionLayoutHint = alignContext?.layoutHint ?? 'mixed';
  const alignMenu = useMemo(
    () => ({
      items: buildFreeAlignMenu(align, {
        layoutHint,
        selectionCount: alignContext?.selectionCount ?? selectedWidgetIds.length,
      }),
    }),
    [alignContext, layoutHint, selectedWidgetIds.length],
  );
  const quickAlignIcon = (action: Parameters<typeof alignSelectedWidgetsFree>[0]) => {
    switch (action) {
      case 'distributeH':
        return <ColumnWidthOutlined />;
      case 'distributeV':
        return <ColumnHeightOutlined />;
      case 'relTop':
      case 'relLeft':
        return <AlignLeftOutlined />;
      case 'hcenter':
      case 'vcenter':
      case 'equalSize':
        return <AlignCenterOutlined />;
      default:
        return <AlignCenterOutlined />;
    }
  };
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
      <Typography.Text type="secondary">
        v{version}
        {dirty ? ' · 未保存' : ''}
        {!layoutDirty && !dirty && !remoteLayoutConflict && !layoutPatchBlocked ? ' · 布局已同步' : ''}
        {layoutDirty && !dirty && !layoutPatchBlocked ? ' · 布局未同步' : ''}
        {layoutPatchBlocked || remoteLayoutConflict ? ' · 布局冲突' : ''}
      </Typography.Text>
      {remoteLayoutConflict?.canPullRemote && (
        <Button
          size="small"
          type="primary"
          onClick={() => {
            void fetchDashboard(dashboardId).then((detail) => {
              pullRemoteLayoutAfterConflict(detail);
            });
          }}
        >
          拉取远端布局
        </Button>
      )}
      {remoteLayoutConflict && (
        <Button size="small" danger onClick={dismissRemoteLayoutConflict}>
          知道了
        </Button>
      )}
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
        <Button size="small" disabled={!selectedWidgetId} onClick={copySelectedWidgets}>
          复制
        </Button>
        <Button size="small" disabled={!widgetClipboard?.widgets?.length} onClick={pasteWidgets}>
          粘贴
        </Button>
        {freeLayout && hasSelection && (
          <>
            <Button size="small" onClick={() => reorderSelectedWidgetsZ('front')}>
              置于顶层
            </Button>
            <Button size="small" onClick={() => reorderSelectedWidgetsZ('back')}>
              置于底层
            </Button>
          </>
        )}
        {freeLayout && selectedWidgetIds.length >= 2 && (
          <>
            <Button.Group size="small">
              {QUICK_ALIGN_BY_LAYOUT[layoutHint].map(({ action, label }) => (
                <Tooltip key={action} title={label}>
                  <Button
                    size="small"
                    icon={quickAlignIcon(action)}
                    onClick={() => alignSelectedWidgetsFree(action, canvasGridWidth)}
                  />
                </Tooltip>
              ))}
            </Button.Group>
            <Dropdown menu={alignMenu} trigger={['click']}>
              <Button size="small">分布对齐</Button>
            </Dropdown>
            <Button size="small" onClick={groupSelectedWidgets}>
              成组
            </Button>
          </>
        )}
        <Button size="small" icon={<BgColorsOutlined />} onClick={() => setThemeOpen(true)}>
          主题
        </Button>
        <Button type="primary" size="small" loading={saving} onClick={onSave} data-testid="designer-save-btn">
          保存
        </Button>
        {showVersionHistory && <DesignerVersionHistoryDrawer dashboardId={dashboardId} />}
        <Drawer title="仪表盘主题与背景" open={themeOpen} onClose={() => setThemeOpen(false)} width={320}>
          <DesignerThemePanel canvasGridWidth={canvasGridWidth} />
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
