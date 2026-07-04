import { useCallback, useState } from 'react';
import { isFreePositionMode } from '../utils/layoutFree';
import {
  COMPONENT_DRAG_MIME,
  defaultWidgetSize,
  pointerToGridCell,
  type ComponentDropPayload,
  type GridPlacement,
} from '../utils/dashboardLayoutUtils';
import {
  defaultWidgetFreeSize,
  pointerToFreePlacement,
} from '../utils/layoutFree';
import type { DashboardLayout } from '../types/dashboard';

export interface ComponentDropContext {
  tabWidgetId?: string;
  tabKey?: string;
}

export interface UseComponentDropHandlersOptions {
  editable?: boolean;
  layout: DashboardLayout;
  containerRef: React.RefObject<HTMLElement | null>;
  onComponentDrop?: (payload: ComponentDropPayload, placement: GridPlacement) => void;
  dropContext?: ComponentDropContext;
  /** 栅格模式 */
  cols: number;
  rowHeight: number;
  margin: [number, number];
  gridWidth: number;
  gridPadding?: number;
  /** 自由画布模式 */
  canvasWidth: number;
}

export function useComponentDropHandlers({
  editable,
  layout,
  containerRef,
  onComponentDrop,
  dropContext,
  cols,
  rowHeight,
  margin,
  gridWidth,
  gridPadding = 8,
  canvasWidth,
}: UseComponentDropHandlersOptions) {
  const [dropHighlight, setDropHighlight] = useState(false);
  const freeMode = isFreePositionMode(layout);

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      if (!editable || !onComponentDrop) return;
      if (!e.dataTransfer.types.includes(COMPONENT_DRAG_MIME)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      setDropHighlight(true);
    },
    [editable, onComponentDrop],
  );

  const handleDragLeave = useCallback(() => setDropHighlight(false), []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      setDropHighlight(false);
      if (!editable || !onComponentDrop || !containerRef.current) return;
      const raw = e.dataTransfer.getData(COMPONENT_DRAG_MIME);
      if (!raw) return;
      e.preventDefault();
      try {
        const payload = JSON.parse(raw) as ComponentDropPayload;
        const kind = payload.kind === 'chart' ? 'chart' : payload.kind;
        let placement: GridPlacement;
        if (freeMode) {
          const size = defaultWidgetFreeSize(kind, layout, canvasWidth);
          const pos = pointerToFreePlacement(
            e.clientX,
            e.clientY,
            containerRef.current,
            canvasWidth,
            size,
          );
          placement = {
            x: 0,
            y: 0,
            freeLeft: pos.left,
            freeTop: pos.top,
            tabWidgetId: dropContext?.tabWidgetId,
            tabKey: dropContext?.tabKey,
          };
        } else {
          const size = defaultWidgetSize(kind);
          const cell = pointerToGridCell(
            e.clientX,
            e.clientY,
            containerRef.current,
            cols,
            rowHeight,
            margin,
            gridWidth,
            gridPadding,
            size,
          );
          placement = {
            ...cell,
            tabWidgetId: dropContext?.tabWidgetId,
            tabKey: dropContext?.tabKey,
          };
        }
        onComponentDrop(payload, placement);
      } catch {
        /* ignore malformed drop */
      }
    },
    [
      editable,
      onComponentDrop,
      containerRef,
      freeMode,
      layout,
      canvasWidth,
      dropContext,
      cols,
      rowHeight,
      margin,
      gridWidth,
      gridPadding,
    ],
  );

  return { dropHighlight, handleDragOver, handleDragLeave, handleDrop };
}
