import { CloseOutlined } from '@ant-design/icons';
import { Button, Typography } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ChartQueryResult } from '../../../types/chart';
import type { ChartItem } from '../../../types/dashboard';
import type { DrillStackEntry } from '../../../types/interaction';
import DesignerChartPreviewPanel from './DesignerChartPreviewPanel';
import type { DashboardQueryBody } from '../../../utils/dashboardQueryFilters';
import {
  clampPreviewRect,
  createDefaultPreviewRect,
  readStoredPreviewRect,
  readViewportSize,
  storePreviewRect,
  type PreviewWindowRect,
} from './designerPreviewWindowGeometry';

interface Props {
  chart?: ChartItem;
  open: boolean;
  onClose: () => void;
  previewData?: ChartQueryResult;
  batchLoading?: boolean;
  drillStack: DrillStackEntry[];
  exportQueryBody: DashboardQueryBody | undefined;
  onDrillPop?: (chartId: string, depth: number) => void;
  onDrillClear?: (chartId: string) => void;
  onChartSliceClick?: (chartId: string, fieldName: string, value: string) => void;
}

type DragMode = 'move' | 'resize-se' | 'resize-e' | 'resize-s';

/** 屏幕居中、黄金比例默认尺寸，支持拖拽移动与右下角缩放 */
export default function DesignerChartPreviewDrawer({
  chart,
  open,
  onClose,
  previewData,
  batchLoading,
  drillStack,
  exportQueryBody,
  onDrillPop,
  onDrillClear,
  onChartSliceClick,
}: Props) {
  const [rect, setRect] = useState<PreviewWindowRect>(() => createDefaultPreviewRect(readViewportSize()));
  const dragRef = useRef<{
    mode: DragMode;
    startX: number;
    startY: number;
    origin: PreviewWindowRect;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    const viewport = readViewportSize();
    const stored = readStoredPreviewRect(viewport);
    const centered = createDefaultPreviewRect(viewport);
    if (!stored || stored.width < 200 || stored.height < 160) {
      setRect(centered);
      return;
    }
    setRect(stored);
  }, [open, chart?.id]);

  useEffect(() => {
    if (!open) return;
    const onResize = () => {
      setRect((prev) => clampPreviewRect(prev, readViewportSize()));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [open]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const viewport = readViewportSize();
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (drag.mode === 'move') {
        setRect(
          clampPreviewRect(
            {
              ...drag.origin,
              x: drag.origin.x + dx,
              y: drag.origin.y + dy,
            },
            viewport,
          ),
        );
        return;
      }
      const next: PreviewWindowRect = { ...drag.origin };
      if (drag.mode === 'resize-se' || drag.mode === 'resize-e') {
        next.width = drag.origin.width + dx;
      }
      if (drag.mode === 'resize-se' || drag.mode === 'resize-s') {
        next.height = drag.origin.height + dy;
      }
      setRect(clampPreviewRect(next, viewport));
    };
    const onUp = () => {
      if (!dragRef.current) return;
      dragRef.current = null;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      setRect((prev) => {
        storePreviewRect(prev);
        return prev;
      });
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    return () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
  }, []);

  const startDrag = (mode: DragMode, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      origin: { ...rect },
    };
    const cursor =
      mode === 'move' ? 'move' : mode === 'resize-e' ? 'ew-resize' : mode === 'resize-s' ? 'ns-resize' : 'nwse-resize';
    document.body.style.cursor = cursor;
    document.body.style.userSelect = 'none';
  };

  if (!open || !chart) return null;

  const windowNode = (
    <div
      role="dialog"
      aria-label="实时预览"
      style={{
        position: 'fixed',
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
        zIndex: 2000,
        display: 'flex',
        flexDirection: 'column',
        background: '#fff',
        borderRadius: 10,
        boxShadow: '0 12px 40px rgba(0,0,0,0.18)',
        border: '1px solid #e8e8e8',
        overflow: 'hidden',
        boxSizing: 'border-box',
      }}
    >
      <div
        onMouseDown={(e) => startDrag('move', e)}
        style={{
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          padding: '8px 12px',
          borderBottom: '1px solid #f0f0f0',
          background: '#fafafa',
          cursor: 'move',
          userSelect: 'none',
        }}
      >
        <Typography.Text strong style={{ fontSize: 13 }}>
          实时预览
          <Typography.Text type="secondary" style={{ fontSize: 12, marginLeft: 8, fontWeight: 400 }}>
            {chart.title}
          </Typography.Text>
        </Typography.Text>
        <Button
          type="text"
          size="small"
          icon={<CloseOutlined />}
          aria-label="关闭预览"
          onClick={(e) => {
            e.stopPropagation();
            storePreviewRect(rect);
            onClose();
          }}
        />
      </div>
      <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <DesignerChartPreviewPanel
          chart={chart}
          previewData={previewData}
          batchLoading={batchLoading}
          drillStack={drillStack}
          exportQueryBody={exportQueryBody}
          onDrillPop={onDrillPop}
          onDrillClear={onDrillClear}
          onChartSliceClick={onChartSliceClick}
          showHeader={false}
        />
      </div>
      <div
        role="separator"
        aria-label="调整预览窗宽度"
        onMouseDown={(e) => startDrag('resize-e', e)}
        style={{
          position: 'absolute',
          right: 0,
          top: 36,
          bottom: 12,
          width: 8,
          cursor: 'ew-resize',
        }}
      />
      <div
        role="separator"
        aria-label="调整预览窗高度"
        onMouseDown={(e) => startDrag('resize-s', e)}
        style={{
          position: 'absolute',
          left: 0,
          right: 12,
          bottom: 0,
          height: 8,
          cursor: 'ns-resize',
        }}
      />
      <div
        role="separator"
        aria-label="调整预览窗大小"
        onMouseDown={(e) => startDrag('resize-se', e)}
        style={{
          position: 'absolute',
          right: 0,
          bottom: 0,
          width: 18,
          height: 18,
          cursor: 'nwse-resize',
          background:
            'linear-gradient(135deg, transparent 0%, transparent 50%, #bfbfbf 50%, #bfbfbf 55%, transparent 55%, transparent 60%, #bfbfbf 60%, #bfbfbf 65%, transparent 65%)',
        }}
      />
    </div>
  );

  return createPortal(windowNode, document.body);
}
