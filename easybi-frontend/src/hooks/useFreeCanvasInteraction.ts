import { useCallback, useMemo, useRef, useState } from 'react';
import type { ChartItem, DashboardLayout, DashboardWidget, WidgetFreeRect } from '../types/dashboard';
import type { SnapGuideLine } from '../utils/dashboardLayoutUtils';
import { applySelectionLayoutDelta } from '../utils/widgetSelectionDelta';
import {
  bumpWidgetZIndex,
  clampFreeRectToCanvas,
  expandSelectionByGroup,
  reorderWidgetZIndex,
  resolveMoveUnit,
  snapFreeRect,
  snapFreeRectToPeers,
  syncWidgetFreeGrid,
  widgetMinFreeSize,
} from '../utils/layoutFree';

export type FreeResizeDir = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

export const FREE_CANVAS_RESIZE_HANDLES: FreeResizeDir[] = [
  'n',
  's',
  'e',
  'w',
  'ne',
  'nw',
  'se',
  'sw',
];

/** 低于该像素位移视为点击选中，不触发拖拽 */
const FREE_DRAG_THRESHOLD_PX = 4;

interface InteractionState {
  kind: 'move' | 'resize';
  widgetId: string;
  dir?: FreeResizeDir;
  startX: number;
  startY: number;
  startLeft: number;
  startTop: number;
  startWidth: number;
  startHeight: number;
  fine: boolean;
  startPositions: Map<string, { left: number; top: number }>;
}

/** 按手柄方向计算缩放中的 free 矩形（未吸附/贴边）。 */
export function applyFreeResizeRaw(
  state: InteractionState,
  dx: number,
  dy: number,
  minWidth: number,
  minHeight: number,
  lockAspectRatio?: boolean,
  aspectRatio?: number,
): WidgetFreeRect {
  let left = state.startLeft;
  let top = state.startTop;
  let width = state.startWidth;
  let height = state.startHeight;
  const dir = state.dir ?? 'se';

  if (dir.includes('e')) width = state.startWidth + dx;
  if (dir.includes('w')) {
    width = state.startWidth - dx;
    left = state.startLeft + dx;
  }
  if (dir.includes('s')) height = state.startHeight + dy;
  if (dir.includes('n')) {
    height = state.startHeight - dy;
    top = state.startTop + dy;
  }

  width = Math.max(minWidth, width);
  height = Math.max(minHeight, height);

  if (lockAspectRatio && aspectRatio && aspectRatio > 0) {
    const ratio = aspectRatio;
    if (dir === 'e' || dir === 'w') height = Math.max(minHeight, width / ratio);
    else if (dir === 'n' || dir === 's') width = Math.max(minWidth, height * ratio);
    else {
      const byW = Math.max(minHeight, width / ratio);
      const byH = Math.max(minWidth, height * ratio);
      if (Math.abs(dx) >= Math.abs(dy)) height = byW;
      else width = byH;
    }
  }

  left = Math.max(0, left);
  top = Math.max(0, top);

  if (dir.includes('w')) left = state.startLeft + state.startWidth - width;
  if (dir.includes('n')) top = state.startTop + state.startHeight - height;

  return { left, top, width, height, zIndex: undefined };
}

function collectStartPositions(
  widgets: DashboardWidget[],
  primaryId: string,
  selectedIds: Set<string>,
): Map<string, { left: number; top: number }> {
  const map = new Map<string, { left: number; top: number }>();
  const multi = selectedIds.size > 1 && selectedIds.has(primaryId);
  for (const w of widgets) {
    if (!w.free) continue;
    if (w.id === primaryId || (multi && selectedIds.has(w.id))) {
      map.set(w.id, { left: w.free.left, top: w.free.top });
    }
  }
  return map;
}

export interface UseFreeCanvasInteractionOptions {
  editable?: boolean;
  layout: DashboardLayout;
  canvasWidth: number;
  snapEnabled?: boolean;
  visibleWidgets: DashboardWidget[];
  selectionSet: Set<string>;
  resolveChart: (widget: DashboardWidget) => ChartItem | undefined;
  onLayoutChange?: (widgets: DashboardWidget[]) => void;
  onLayoutCommit?: (widgets: DashboardWidget[]) => void;
  onSelectWidget?: (widgetId: string | null, options?: { additive?: boolean }) => void;
}

/** 自由画布 pointer 拖拽/缩放/多选联动与吸附预览。 */
export function useFreeCanvasInteraction({
  editable = false,
  layout,
  canvasWidth,
  snapEnabled = true,
  visibleWidgets,
  selectionSet,
  resolveChart,
  onLayoutChange,
  onLayoutCommit,
  onSelectWidget,
}: UseFreeCanvasInteractionOptions) {
  const interactionRef = useRef<InteractionState | null>(null);
  const pendingPointerRef = useRef<{
    widgetId: string;
    startX: number;
    startY: number;
    fine: boolean;
    pointerId: number;
  } | null>(null);
  const widgetsRef = useRef<DashboardWidget[]>([]);

  const [interactingId, setInteractingId] = useState<string | null>(null);
  const [previewWidgets, setPreviewWidgets] = useState<DashboardWidget[] | null>(null);
  const [snapGuides, setSnapGuides] = useState<SnapGuideLine[]>([]);

  const moveUnit = resolveMoveUnit(layout);
  const displayWidgets = previewWidgets ?? visibleWidgets;
  widgetsRef.current = displayWidgets;

  const moveSelectionSet = useMemo(
    () => expandSelectionByGroup(displayWidgets, selectionSet),
    [displayWidgets, selectionSet],
  );

  const syncAndEmit = useCallback(
    (widgets: DashboardWidget[], commit: boolean) => {
      const synced = widgets.map((w) => syncWidgetFreeGrid(w, layout, canvasWidth));
      if (commit) {
        if (onLayoutCommit) onLayoutCommit(synced);
        else onLayoutChange?.(synced);
      } else {
        onLayoutChange?.(synced);
      }
    },
    [layout, canvasWidth, onLayoutChange, onLayoutCommit],
  );

  const endInteraction = useCallback(
    (commit: boolean, fine = false) => {
      const state = interactionRef.current;
      if (!state) return;
      let finalWidgets = widgetsRef.current;
      if (commit) {
        finalWidgets = finalWidgets.map((w) => {
          if (!w.free) return w;
          const touched =
            w.id === state.widgetId ||
            (selectionSet.has(state.widgetId) &&
              selectionSet.has(w.id) &&
              state.startPositions.has(w.id));
          if (!touched) return w;
          const mins = widgetMinFreeSize(w, layout, canvasWidth, resolveChart(w));
          const stepped = snapFreeRect(w.free, fine || state.fine, moveUnit, mins);
          const clamped = clampFreeRectToCanvas(stepped, mins, canvasWidth);
          return { ...w, free: { ...clamped, zIndex: w.free.zIndex } };
        });
        syncAndEmit(finalWidgets, true);
      }
      interactionRef.current = null;
      setInteractingId(null);
      setPreviewWidgets(null);
      setSnapGuides([]);
    },
    [layout, canvasWidth, moveUnit, selectionSet, syncAndEmit, resolveChart],
  );

  const onPointerMove = useCallback(
    (e: PointerEvent) => {
      const state = interactionRef.current;
      if (!state || !editable) return;
      const dx = e.clientX - state.startX;
      const dy = e.clientY - state.startY;
      const widgets = widgetsRef.current;
      const target = widgets.find((w) => w.id === state.widgetId);
      if (!target?.free) return;

      const mins = widgetMinFreeSize(target, layout, canvasWidth, resolveChart(target));

      if (state.kind === 'move') {
        let primaryRect: WidgetFreeRect = {
          ...target.free,
          left: Math.max(0, state.startLeft + dx),
          top: Math.max(0, state.startTop + dy),
        };
        const snapped = snapFreeRectToPeers(primaryRect, state.widgetId, widgets, {
          snapEnabled,
          canvasWidth,
        });
        primaryRect = clampFreeRectToCanvas(snapped.rect, mins, canvasWidth);
        setSnapGuides(snapped.guides);
        const next = applySelectionLayoutDelta({
          mode: 'free',
          widgets,
          primaryId: state.widgetId,
          primaryRect,
          startPositions: state.startPositions,
          selectedIds: moveSelectionSet,
        });
        widgetsRef.current = next;
        setPreviewWidgets(next);
        return;
      }

      const raw = applyFreeResizeRaw(
        state,
        dx,
        dy,
        mins.width,
        mins.height,
        target.free.lockAspectRatio,
        target.free.aspectRatio ?? target.free.width / target.free.height,
      );
      let primaryRect: WidgetFreeRect = clampFreeRectToCanvas(
        { ...target.free, ...raw, zIndex: target.free.zIndex },
        mins,
        canvasWidth,
      );
      const snapped = snapFreeRectToPeers(primaryRect, state.widgetId, widgets, {
        snapEnabled,
        canvasWidth,
      });
      primaryRect = clampFreeRectToCanvas(snapped.rect, mins, canvasWidth);
      setSnapGuides(snapped.guides);
      const next = applySelectionLayoutDelta({
        mode: 'free',
        widgets,
        primaryId: state.widgetId,
        primaryRect,
        startPositions: state.startPositions,
        selectedIds: selectionSet,
      });
      widgetsRef.current = next;
      setPreviewWidgets(next);
    },
    [editable, layout, canvasWidth, selectionSet, moveSelectionSet, snapEnabled, resolveChart],
  );

  const onPointerUp = useCallback(
    (e: PointerEvent) => {
      endInteraction(true, e.ctrlKey || e.metaKey);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    },
    [endInteraction, onPointerMove],
  );

  const beginMove = useCallback(
    (widgetId: string, clientX: number, clientY: number, fine: boolean) => {
      if (!editable) return;
      const w = widgetsRef.current.find((x) => x.id === widgetId);
      if (!w?.free) return;
      const bumped = bumpWidgetZIndex(widgetsRef.current, widgetId);
      widgetsRef.current = bumped;
      setPreviewWidgets(bumped);
      interactionRef.current = {
        kind: 'move',
        widgetId,
        startX: clientX,
        startY: clientY,
        startLeft: w.free.left,
        startTop: w.free.top,
        startWidth: w.free.width,
        startHeight: w.free.height,
        fine,
        startPositions: collectStartPositions(bumped, widgetId, moveSelectionSet),
      };
      setInteractingId(widgetId);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
    },
    [editable, moveSelectionSet, onPointerMove, onPointerUp],
  );

  const handleItemPointerDown = useCallback(
    (widgetId: string, e: React.PointerEvent) => {
      if (!editable) return;
      e.preventDefault();
      e.stopPropagation();
      onSelectWidget?.(widgetId, { additive: e.ctrlKey || e.metaKey });

      pendingPointerRef.current = {
        widgetId,
        startX: e.clientX,
        startY: e.clientY,
        fine: e.ctrlKey || e.metaKey,
        pointerId: e.pointerId,
      };

      const onPendingMove = (ev: PointerEvent) => {
        const pending = pendingPointerRef.current;
        if (!pending || ev.pointerId !== pending.pointerId || interactionRef.current) return;
        const dx = ev.clientX - pending.startX;
        const dy = ev.clientY - pending.startY;
        if (Math.abs(dx) < FREE_DRAG_THRESHOLD_PX && Math.abs(dy) < FREE_DRAG_THRESHOLD_PX) return;
        pendingPointerRef.current = null;
        beginMove(pending.widgetId, pending.startX, pending.startY, pending.fine);
        onPointerMove(ev);
      };

      const onPendingUp = (ev: PointerEvent) => {
        const pending = pendingPointerRef.current;
        if (pending && ev.pointerId === pending.pointerId) {
          pendingPointerRef.current = null;
        }
        if (interactionRef.current) {
          endInteraction(true, ev.ctrlKey || e.metaKey);
          window.removeEventListener('pointermove', onPointerMove);
          window.removeEventListener('pointerup', onPointerUp);
        }
        window.removeEventListener('pointermove', onPendingMove);
        window.removeEventListener('pointerup', onPendingUp);
      };

      window.addEventListener('pointermove', onPendingMove);
      window.addEventListener('pointerup', onPendingUp);
    },
    [editable, onSelectWidget, beginMove, onPointerMove, onPointerUp, endInteraction],
  );

  const startResize = useCallback(
    (widgetId: string, dir: FreeResizeDir, e: React.PointerEvent) => {
      if (!editable) return;
      const w = widgetsRef.current.find((x) => x.id === widgetId);
      if (!w?.free) return;
      e.preventDefault();
      e.stopPropagation();
      setPreviewWidgets(widgetsRef.current);
      interactionRef.current = {
        kind: 'resize',
        widgetId,
        dir,
        startX: e.clientX,
        startY: e.clientY,
        startLeft: w.free.left,
        startTop: w.free.top,
        startWidth: w.free.width,
        startHeight: w.free.height,
        fine: e.ctrlKey || e.metaKey,
        startPositions: collectStartPositions(widgetsRef.current, widgetId, selectionSet),
      };
      setInteractingId(widgetId);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
    },
    [editable, selectionSet, onPointerMove, onPointerUp],
  );

  const applyZOrder = useCallback(
    (widgetId: string, position: 'front' | 'back') => {
      if (!editable) return;
      const ids =
        selectionSet.has(widgetId) && selectionSet.size > 1 ? selectionSet : new Set([widgetId]);
      const next = reorderWidgetZIndex(displayWidgets, ids, position).map((w) =>
        w.free ? syncWidgetFreeGrid(w, layout, canvasWidth) : w,
      );
      syncAndEmit(next, true);
    },
    [editable, selectionSet, displayWidgets, layout, canvasWidth, syncAndEmit],
  );

  return {
    displayWidgets,
    interactingId,
    snapGuides,
    handleItemPointerDown,
    startResize,
    applyZOrder,
  };
}
