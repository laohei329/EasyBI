import { Checkbox, InputNumber, Space, Typography } from 'antd';
import { useMemo } from 'react';
import { useDashboardStore } from '../../../stores/useDashboardStore';
import type { DashboardWidget, WidgetFreeRect } from '../../../types/dashboard';
import { isFreePositionMode } from '../../../utils/layoutFree';
import { findWidgetScope } from '../../../utils/widgetLayoutScope';
import { parseTabConfig } from '../../../utils/widgetConfig';

export default function DesignerFreeLayoutPanel() {
  const layoutConfig = useDashboardStore((s) => s.layoutConfig);
  const layoutMode = useDashboardStore((s) => s.layoutMode);
  const selectedWidgetId = useDashboardStore((s) => s.selectedWidgetId);
  const selectedWidgetIds = useDashboardStore((s) => s.selectedWidgetIds);
  const updateSelectedWidgetsFree = useDashboardStore((s) => s.updateSelectedWidgetsFree);

  const targetId = selectedWidgetIds[0] ?? selectedWidgetId;
  const freeMode = isFreePositionMode(layoutConfig);
  const canvasWidth = layoutConfig.grid?.designWidth ?? 1200;

  const widget = useMemo((): DashboardWidget | null => {
    if (!targetId || !freeMode) return null;
    const scope = findWidgetScope(layoutConfig, targetId, layoutMode);
    if (!scope) return null;
    if (scope.kind === 'tab' && scope.tabWidgetId && scope.tabKey) {
      const tab = layoutConfig.widgets.find((w) => w.id === scope.tabWidgetId);
      const cfg = tab ? parseTabConfig(tab.config) : undefined;
      return cfg?.tabs?.find((t) => t.key === scope.tabKey)?.widgets?.find((w) => w.id === targetId) ?? null;
    }
    if (scope.kind === 'mobile') {
      return layoutConfig.mobile?.widgets?.find((w) => w.id === targetId) ?? null;
    }
    return layoutConfig.widgets.find((w) => w.id === targetId) ?? null;
  }, [targetId, freeMode, layoutConfig, layoutMode]);

  if (!freeMode || !widget?.free) return null;

  const f: WidgetFreeRect = widget.free;
  const patch = (next: Partial<WidgetFreeRect>) => updateSelectedWidgetsFree(next);

  return (
    <div style={{ padding: '12px 16px', borderBottom: '1px solid #f0f0f0', background: '#fafafa' }}>
      <Typography.Text strong style={{ fontSize: 13 }}>
        自由布局（px）
      </Typography.Text>
      <Space wrap style={{ marginTop: 8 }} size={8}>
        <span>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            X{' '}
          </Typography.Text>
          <InputNumber
            size="small"
            min={0}
            max={canvasWidth}
            value={Math.round(f.left)}
            onChange={(v) => v != null && patch({ left: v })}
            style={{ width: 72 }}
          />
        </span>
        <span>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Y{' '}
          </Typography.Text>
          <InputNumber
            size="small"
            min={0}
            value={Math.round(f.top)}
            onChange={(v) => v != null && patch({ top: v })}
            style={{ width: 72 }}
          />
        </span>
        <span>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            宽{' '}
          </Typography.Text>
          <InputNumber
            size="small"
            min={1}
            value={Math.round(f.width)}
            onChange={(v) => v != null && patch({ width: v })}
            style={{ width: 72 }}
          />
        </span>
        <span>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            高{' '}
          </Typography.Text>
          <InputNumber
            size="small"
            min={1}
            value={Math.round(f.height)}
            onChange={(v) => v != null && patch({ height: v })}
            style={{ width: 72 }}
          />
        </span>
        <Checkbox
          checked={!!f.lockAspectRatio}
          onChange={(e) => {
            const lock = e.target.checked;
            if (lock && f.width > 0 && f.height > 0) {
              patch({ lockAspectRatio: true, aspectRatio: f.width / f.height });
            } else {
              patch({ lockAspectRatio: lock });
            }
          }}
        >
          锁定比例
        </Checkbox>
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {f.left},{f.top} · {f.width}×{f.height}
        </Typography.Text>
      </Space>
    </div>
  );
}
