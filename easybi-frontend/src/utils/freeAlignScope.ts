import type { DashboardLayout } from '../types/dashboard';
import {
  FREE_CANVAS_PADDING,
  gridWidgetToFreeRect,
  isFreePositionMode,
} from './layoutFree';
import { findWidgetScope, type WidgetCanvasScope } from './widgetLayoutScope';
import { findTabWidgetInLayout } from './tabLayoutUtils';

/** 自由布局垂直对齐参考高度（设计视口，非全画布滚动高度） */
export const DEFAULT_FREE_DESIGN_VIEWPORT_HEIGHT = 600;
/** Tab 页签标题栏 + 内边距占用（px） */
export const TAB_PANE_CHROME_HEIGHT = 48;

export function scopeAlignKey(scope: WidgetCanvasScope): string {
  if (scope.kind === 'root') return 'root';
  if (scope.kind === 'mobile') return 'mobile';
  return `tab:${scope.tabWidgetId}:${scope.tabKey}`;
}

/** 多选对齐须在同一画布作用域内 */
export function validateAlignSelectionScope(
  layout: DashboardLayout,
  widgetIds: string[],
  layoutMode: 'desktop' | 'mobile',
): { ok: true; scope: WidgetCanvasScope } | { ok: false; message: string } {
  if (widgetIds.length < 2) {
    return { ok: false, message: '请至少选择两个组件' };
  }
  let scope: WidgetCanvasScope | null = null;
  for (const id of widgetIds) {
    const s = findWidgetScope(layout, id, layoutMode);
    if (!s) return { ok: false, message: '所选组件不存在或已删除' };
    if (!scope) scope = s;
    else if (scopeAlignKey(scope) !== scopeAlignKey(s)) {
      return {
        ok: false,
        message: '不能跨根画布、移动端或 Tab 页签多选对齐，请在同一画布内选择组件',
      };
    }
  }
  return { ok: true, scope: scope! };
}

/** 对齐 / 钳制使用的有效画布宽高 */
export function resolveAlignCanvasBounds(
  layout: DashboardLayout,
  scope: WidgetCanvasScope,
  liveCanvasWidth?: number,
): { width: number; height: number } {
  const designWidth = layout.grid?.designWidth ?? 1200;
  const viewportHeight =
    layout.grid?.designHeight ?? DEFAULT_FREE_DESIGN_VIEWPORT_HEIGHT;
  const pad = FREE_CANVAS_PADDING;

  if (scope.kind === 'tab' && scope.tabWidgetId) {
    const tab = findTabWidgetInLayout(layout, scope.tabWidgetId);
    if (tab && isFreePositionMode(layout) && tab.free) {
      return {
        width: Math.max(280, tab.free.width - pad * 2),
        height: Math.max(160, tab.free.height - TAB_PANE_CHROME_HEIGHT),
      };
    }
    if (tab && isFreePositionMode(layout)) {
      const rect = gridWidgetToFreeRect(tab, layout, designWidth);
      return {
        width: Math.max(280, rect.width - pad * 2),
        height: Math.max(160, rect.height - TAB_PANE_CHROME_HEIGHT),
      };
    }
  }

  return {
    width: liveCanvasWidth ?? designWidth,
    height: viewportHeight,
  };
}

/** 整组平移边界钳制，保持组件间距 */
export function clampGroupDelta(
  bbox: { left: number; right: number; top: number; bottom: number },
  dx: number,
  dy: number,
  canvasWidth: number,
  canvasHeight: number,
  pad = FREE_CANVAS_PADDING,
): { dx: number; dy: number } {
  let ndx = dx;
  let ndy = dy;
  const availW = canvasWidth - pad * 2;
  const groupW = bbox.right - bbox.left;
  if (groupW > availW) {
    ndx = pad - bbox.left;
  } else {
    if (bbox.left + ndx < pad) ndx += pad - (bbox.left + ndx);
    if (bbox.right + ndx > canvasWidth - pad) ndx -= bbox.right + ndx - (canvasWidth - pad);
  }
  const availH = canvasHeight - pad * 2;
  const groupH = bbox.bottom - bbox.top;
  if (groupH > availH) {
    ndy = pad - bbox.top;
  } else {
    if (bbox.top + ndy < pad) ndy += pad - (bbox.top + ndy);
    if (bbox.bottom + ndy > canvasHeight - pad) ndy -= bbox.bottom + ndy - (canvasHeight - pad);
  }
  return { dx: ndx, dy: ndy };
}

export function detectFreeRectOverlap(
  a: { left: number; top: number; width: number; height: number },
  b: { left: number; top: number; width: number; height: number },
): boolean {
  return (
    a.left < b.left + b.width &&
    a.left + a.width > b.left &&
    a.top < b.top + b.height &&
    a.top + a.height > b.top
  );
}

export function detectSelectionOverlap(
  widgets: { id: string; free?: { left: number; top: number; width: number; height: number } }[],
  selectedIds: Set<string>,
): boolean {
  const rects = widgets
    .filter((w) => selectedIds.has(w.id) && w.free)
    .map((w) => w.free!);
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      if (detectFreeRectOverlap(rects[i], rects[j])) return true;
    }
  }
  return false;
}
