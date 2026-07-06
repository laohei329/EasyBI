import type {
  ChartItem,
  DashboardLayout,
  DashboardWidget,
  WidgetFreeRect,
} from '../types/dashboard';
import {
  gridColWidth,
  resolveGridRowHeight,
  defaultWidgetSize,
  type GridPlacement,
  type SnapGuideLine,
} from './dashboardLayoutUtils';
import { getFreeStackSiblings } from './widgetLayoutScope';
import {
  inferSelectionLayout,
  resolveLayoutMismatchHint,
} from './freeAlignConfig';
import { clampGroupDelta, detectSelectionOverlap } from './freeAlignScope';
import { applySelectionLayoutDelta } from './widgetSelectionDelta';
import { isKpiChart, resolveKpiWidgetBounds } from './kpiWidgetLayout';

export const DEFAULT_FREE_MOVE_UNIT = 5;
export const FREE_CANVAS_PADDING = 8;
/** 自由模式粘贴时像素偏移 */
export const FREE_PASTE_OFFSET_PX = 16;
/** 拖拽时与其他组件边/中心对齐的吸附阈值（px） */
export const FREE_SNAP_THRESHOLD_PX = 6;

export type FreeAlignAction =
  | 'left'
  | 'right'
  | 'top'
  | 'bottom'
  | 'hcenter'
  | 'vcenter'
  /** 选区内顶边对齐（仅改 top，保留 left，适合同行不同高） */
  | 'relTop'
  | 'relBottom'
  /** 选区内垂直中心对齐（仅改 top，适合横向不同高） */
  | 'relMiddle'
  /** 选区内水平中心对齐（仅改 left，适合纵向不同宽） */
  | 'relHCenter'
  | 'relLeft'
  | 'relRight'
  /** 水平/垂直等间距（保留首尾锚点，适配不同宽高） */
  | 'distributeH'
  | 'distributeV'
  /** 在画布可用区域内等间距铺满（首尾贴边） */
  | 'spreadH'
  | 'spreadV'
  | 'equalWidth'
  | 'equalHeight'
  | 'equalSize';

const CANVAS_TRANSLATE_ACTIONS = new Set<FreeAlignAction>([
  'left',
  'right',
  'top',
  'bottom',
  'hcenter',
  'vcenter',
]);

const RELATIVE_EDGE_ACTIONS = new Set<FreeAlignAction>([
  'relTop',
  'relBottom',
  'relMiddle',
  'relHCenter',
  'relLeft',
  'relRight',
]);

const DISTRIBUTE_ACTIONS = new Set<FreeAlignAction>(['distributeH', 'distributeV']);
const SPREAD_ACTIONS = new Set<FreeAlignAction>(['spreadH', 'spreadV']);

/** 等宽/等大小后水平重排间距 */
const EQUAL_WIDTH_REFLOW_GAP = 8;

function freeRectEdges(rect: WidgetFreeRect) {
  return {
    left: rect.left,
    right: rect.left + rect.width,
    centerX: rect.left + rect.width / 2,
    top: rect.top,
    bottom: rect.top + rect.height,
    centerY: rect.top + rect.height / 2,
  };
}

function snapAxis(
  edges: { start: number; end: number; center: number },
  targets: number[],
  threshold: number,
): { offset: number; guide: number | null } {
  const candidates = [
    { pos: edges.start, delta: (t: number) => t - edges.start },
    { pos: edges.end, delta: (t: number) => t - edges.end },
    { pos: edges.center, delta: (t: number) => t - edges.center },
  ];
  let bestOffset = 0;
  let bestDist = threshold + 1;
  let guide: number | null = null;
  for (const c of candidates) {
    for (const t of targets) {
      const dist = Math.abs(c.pos - t);
      if (dist <= threshold && dist < bestDist) {
        bestDist = dist;
        bestOffset = c.delta(t);
        guide = t;
      }
    }
  }
  return { offset: bestOffset, guide };
}

/** 拖拽时吸附到其他组件边/中心及画布边界 */
export function snapFreeRectToPeers(
  rect: WidgetFreeRect,
  widgetId: string,
  peers: DashboardWidget[],
  options: {
    threshold?: number;
    canvasWidth?: number;
    snapEnabled?: boolean;
  } = {},
): { rect: WidgetFreeRect; guides: SnapGuideLine[] } {
  if (options.snapEnabled === false) return { rect, guides: [] };
  const threshold = options.threshold ?? FREE_SNAP_THRESHOLD_PX;
  const guides: SnapGuideLine[] = [];
  const moving = freeRectEdges(rect);

  const targetsX: number[] = [];
  const targetsY: number[] = [];
  if (options.canvasWidth != null) {
    targetsX.push(0, options.canvasWidth);
  }
  targetsY.push(0);

  for (const w of peers) {
    if (w.id === widgetId || !w.free) continue;
    const e = freeRectEdges(w.free);
    targetsX.push(e.left, e.right, e.centerX);
    targetsY.push(e.top, e.bottom, e.centerY);
  }

  const snapX = snapAxis(
    { start: moving.left, end: moving.right, center: moving.centerX },
    targetsX,
    threshold,
  );
  const snapY = snapAxis(
    { start: moving.top, end: moving.bottom, center: moving.centerY },
    targetsY,
    threshold,
  );

  if (snapX.guide != null) guides.push({ orientation: 'vertical', position: snapX.guide });
  if (snapY.guide != null) guides.push({ orientation: 'horizontal', position: snapY.guide });

  return {
    rect: {
      ...rect,
      left: Math.max(0, rect.left + snapX.offset),
      top: Math.max(0, rect.top + snapY.offset),
    },
    guides,
  };
}

/** 限制组件在设计宽度内，可选锁定宽高比 */
export function clampFreeRectToCanvas(
  rect: WidgetFreeRect,
  minSize: Pick<WidgetFreeRect, 'width' | 'height'>,
  canvasWidth: number,
): WidgetFreeRect {
  let { left, top, width, height } = rect;
  width = Math.max(minSize.width, width);
  height = Math.max(minSize.height, height);

  if (rect.lockAspectRatio && rect.aspectRatio && rect.aspectRatio > 0) {
    const ratio = rect.aspectRatio;
    if (width / height > ratio) width = height * ratio;
    else height = width / ratio;
    width = Math.max(minSize.width, width);
    height = Math.max(minSize.height, height);
  }

  const maxWidth = Math.max(minSize.width, canvasWidth - left);
  if (width > maxWidth) width = maxWidth;
  if (left + width > canvasWidth) left = Math.max(0, canvasWidth - width);
  left = Math.max(0, left);
  top = Math.max(0, top);

  return { ...rect, left, top, width, height };
}

export interface FreeAlignResult {
  widgets: DashboardWidget[];
  /** 等宽/等高后选区存在重叠时提示文案 */
  overlapWarning?: string;
}

const EQUAL_SIZE_ACTIONS = new Set<FreeAlignAction>(['equalWidth', 'equalHeight', 'equalSize']);

function applyRelativeEdgeAlign(
  widgets: DashboardWidget[],
  selectedIds: Set<string>,
  action: FreeAlignAction,
  bbox: {
    left: number;
    right: number;
    top: number;
    bottom: number;
    centerX: number;
    centerY: number;
  },
): DashboardWidget[] {
  return widgets.map((w) => {
    if (!selectedIds.has(w.id) || !w.free) return w;
    const f = w.free;
    switch (action) {
      case 'relTop':
        return { ...w, free: { ...f, top: bbox.top } };
      case 'relBottom':
        return { ...w, free: { ...f, top: bbox.bottom - f.height } };
      case 'relMiddle':
        return { ...w, free: { ...f, top: bbox.centerY - f.height / 2 } };
      case 'relHCenter':
        return { ...w, free: { ...f, left: bbox.centerX - f.width / 2 } };
      case 'relLeft':
        return { ...w, free: { ...f, left: bbox.left } };
      case 'relRight':
        return { ...w, free: { ...f, left: bbox.right - f.width } };
      default:
        return w;
    }
  });
}

function applyEvenSpacing(
  widgets: DashboardWidget[],
  selectedIds: Set<string>,
  axis: 'h' | 'v',
  start: number,
  end: number,
): { widgets: DashboardWidget[]; tightReflow: boolean } {
  const selected = widgets
    .filter((w) => selectedIds.has(w.id) && w.free)
    .sort((a, b) => (axis === 'h' ? a.free!.left - b.free!.left : a.free!.top - b.free!.top));
  if (selected.length < 2) return { widgets, tightReflow: false };

  const isH = axis === 'h';
  const totalSize = selected.reduce(
    (sum, w) => sum + (isH ? w.free!.width : w.free!.height),
    0,
  );
  let gap = (end - start - totalSize) / (selected.length - 1);
  const useMinGapReflow = gap < 0;
  if (useMinGapReflow) gap = EQUAL_WIDTH_REFLOW_GAP;

  const positions = new Map<string, number>();
  let cursor = start;
  for (const w of selected) {
    positions.set(w.id, cursor);
    cursor += (isH ? w.free!.width : w.free!.height) + gap;
  }

  const aligned = widgets.map((w) => {
    if (!positions.has(w.id) || !w.free) return w;
    const pos = positions.get(w.id)!;
    return isH
      ? { ...w, free: { ...w.free, left: pos } }
      : { ...w, free: { ...w.free, top: pos } };
  });

  return { widgets: aligned, tightReflow: useMinGapReflow };
}

function applyDistribute(
  widgets: DashboardWidget[],
  selectedIds: Set<string>,
  axis: 'distributeH' | 'distributeV',
): { widgets: DashboardWidget[]; tightReflow: boolean } {
  const selected = widgets
    .filter((w) => selectedIds.has(w.id) && w.free)
    .sort((a, b) =>
      axis === 'distributeH' ? a.free!.left - b.free!.left : a.free!.top - b.free!.top,
    );
  if (selected.length < 2) return { widgets, tightReflow: false };

  const isH = axis === 'distributeH';
  const start = isH ? selected[0].free!.left : selected[0].free!.top;
  const end = isH
    ? selected[selected.length - 1].free!.left + selected[selected.length - 1].free!.width
    : selected[selected.length - 1].free!.top + selected[selected.length - 1].free!.height;
  return applyEvenSpacing(widgets, selectedIds, isH ? 'h' : 'v', start, end);
}

function applyGroupClampToSelection(
  widgets: DashboardWidget[],
  selectedIds: Set<string>,
  canvasWidth: number,
  canvasHeight: number,
): DashboardWidget[] {
  const selected = widgets.filter((w) => selectedIds.has(w.id) && w.free);
  if (selected.length < 2) return widgets;
  const left = Math.min(...selected.map((w) => w.free!.left));
  const right = Math.max(...selected.map((w) => w.free!.left + w.free!.width));
  const top = Math.min(...selected.map((w) => w.free!.top));
  const bottom = Math.max(...selected.map((w) => w.free!.top + w.free!.height));
  const { dx, dy } = clampGroupDelta(
    { left, right, top, bottom },
    0,
    0,
    canvasWidth,
    canvasHeight,
    FREE_CANVAS_PADDING,
  );
  if (dx === 0 && dy === 0) return widgets;
  return widgets.map((w) => {
    if (!selectedIds.has(w.id) || !w.free) return w;
    return {
      ...w,
      free: { ...w.free, left: w.free.left + dx, top: w.free.top + dy },
    };
  });
}

function reflowSelectedHorizontally(
  widgets: DashboardWidget[],
  selectedIds: Set<string>,
  uniformWidth: number,
  gap = EQUAL_WIDTH_REFLOW_GAP,
): DashboardWidget[] {
  const selected = widgets
    .filter((w) => selectedIds.has(w.id) && w.free)
    .sort((a, b) => a.free!.left - b.free!.left);
  if (!selected.length) return widgets;

  const startLeft = Math.min(...selected.map((w) => w.free!.left));
  const positions = new Map<string, { left: number; width: number }>();
  let x = startLeft;
  for (const w of selected) {
    positions.set(w.id, { left: x, width: uniformWidth });
    x += uniformWidth + gap;
  }

  return widgets.map((w) => {
    const pos = positions.get(w.id);
    if (!pos || !w.free) return w;
    return { ...w, free: { ...w.free, left: pos.left, width: pos.width } };
  });
}

function reflowSelectedVertically(
  widgets: DashboardWidget[],
  selectedIds: Set<string>,
  uniformHeight: number,
  gap = EQUAL_WIDTH_REFLOW_GAP,
): DashboardWidget[] {
  const selected = widgets
    .filter((w) => selectedIds.has(w.id) && w.free)
    .sort((a, b) => a.free!.top - b.free!.top);
  if (!selected.length) return widgets;

  const startTop = Math.min(...selected.map((w) => w.free!.top));
  const positions = new Map<string, { top: number; height: number }>();
  let y = startTop;
  for (const w of selected) {
    positions.set(w.id, { top: y, height: uniformHeight });
    y += uniformHeight + gap;
  }

  return widgets.map((w) => {
    const pos = positions.get(w.id);
    if (!pos || !w.free) return w;
    return { ...w, free: { ...w.free, top: pos.top, height: pos.height } };
  });
}

function clampReflowedSelection(
  widgets: DashboardWidget[],
  selectedIds: Set<string>,
  canvasWidth: number,
  canvasHeight: number,
): DashboardWidget[] {
  const pad = FREE_CANVAS_PADDING;
  const selected = widgets.filter((w) => selectedIds.has(w.id) && w.free);
  if (!selected.length) return widgets;
  const left = Math.min(...selected.map((w) => w.free!.left));
  const right = Math.max(...selected.map((w) => w.free!.left + w.free!.width));
  const top = Math.min(...selected.map((w) => w.free!.top));
  const bottom = Math.max(...selected.map((w) => w.free!.top + w.free!.height));
  const clamped = clampGroupDelta(
    { left, right, top, bottom },
    0,
    0,
    canvasWidth,
    canvasHeight,
    pad,
  );
  if (clamped.dx === 0 && clamped.dy === 0) return widgets;
  return widgets.map((w) => {
    if (!selectedIds.has(w.id) || !w.free) return w;
    return {
      ...w,
      free: {
        ...w.free,
        left: w.free.left + clamped.dx,
        top: w.free.top + clamped.dy,
      },
    };
  });
}

function resolveAlignWarnings(
  widgets: DashboardWidget[],
  selectedIds: Set<string>,
  action: FreeAlignAction,
  extra?: string,
): string | undefined {
  const parts: string[] = [];
  if (extra) parts.push(extra);
  const layoutHint = inferSelectionLayout(widgets, selectedIds);
  const mismatch = resolveLayoutMismatchHint(action, layoutHint);
  if (mismatch) parts.push(mismatch);
  if (detectSelectionOverlap(widgets, selectedIds)) {
    parts.push('部分组件发生重叠，可改用「水平/垂直均分」或「等宽/等高排列」');
  }
  return parts.length ? parts.join('；') : undefined;
}

/** 多选分布对齐 / 等大小（画布平移、选区相对、等间距、等宽重排） */
export function applyFreeAlignAction(
  widgets: DashboardWidget[],
  selectedIds: Set<string>,
  action: FreeAlignAction,
  canvasWidth: number,
  canvasHeight: number,
): FreeAlignResult {
  const selected = widgets.filter((w) => selectedIds.has(w.id) && w.free);
  if (selected.length < 2) return { widgets };

  const rects = selected.map((w) => w.free!);
  const left = Math.min(...rects.map((r) => r.left));
  const right = Math.max(...rects.map((r) => r.left + r.width));
  const top = Math.min(...rects.map((r) => r.top));
  const bottom = Math.max(...rects.map((r) => r.top + r.height));
  const maxW = Math.max(...rects.map((r) => r.width));
  const maxH = Math.max(...rects.map((r) => r.height));
  const centerX = (left + right) / 2;
  const centerY = (top + bottom) / 2;
  const pad = FREE_CANVAS_PADDING;

  if (RELATIVE_EDGE_ACTIONS.has(action)) {
    const aligned = applyRelativeEdgeAlign(widgets, selectedIds, action, {
      left,
      right,
      top,
      bottom,
      centerX,
      centerY,
    });
    const clamped = applyGroupClampToSelection(
      aligned,
      selectedIds,
      canvasWidth,
      canvasHeight,
    );
    return {
      widgets: clamped,
      overlapWarning: resolveAlignWarnings(clamped, selectedIds, action),
    };
  }

  if (DISTRIBUTE_ACTIONS.has(action) || SPREAD_ACTIONS.has(action)) {
    const isSpread = SPREAD_ACTIONS.has(action);
    const isH = action === 'distributeH' || action === 'spreadH';
    const { widgets: distributed, tightReflow } = isSpread
      ? applyEvenSpacing(
          widgets,
          selectedIds,
          isH ? 'h' : 'v',
          pad,
          isH ? canvasWidth - pad : canvasHeight - pad,
        )
      : applyDistribute(widgets, selectedIds, action as 'distributeH' | 'distributeV');
    const clamped = applyGroupClampToSelection(
      distributed,
      selectedIds,
      canvasWidth,
      canvasHeight,
    );
    let tightMsg: string | undefined;
    if (tightReflow) {
      tightMsg = isSpread
        ? '画布空间不足，已按最小间距从左/上开始排列'
        : '选区空间不足，已按最小间距重排（首尾锚点未保留）';
    }
    return {
      widgets: clamped,
      overlapWarning: resolveAlignWarnings(clamped, selectedIds, action, tightMsg),
    };
  }

  let dx = 0;
  let dy = 0;
  if (CANVAS_TRANSLATE_ACTIONS.has(action)) {
    switch (action) {
      case 'left':
        dx = pad - left;
        break;
      case 'right':
        dx = canvasWidth - pad - right;
        break;
      case 'hcenter':
        dx = canvasWidth / 2 - centerX;
        break;
      case 'top':
        dy = pad - top;
        break;
      case 'bottom':
        dy = canvasHeight - pad - bottom;
        break;
      case 'vcenter':
        dy = canvasHeight / 2 - centerY;
        break;
      default:
        break;
    }
  }

  if (dx !== 0 || dy !== 0) {
    const clamped = clampGroupDelta({ left, right, top, bottom }, dx, dy, canvasWidth, canvasHeight, pad);
    dx = clamped.dx;
    dy = clamped.dy;
    const next = widgets.map((w) => {
      if (!selectedIds.has(w.id) || !w.free) return w;
      return {
        ...w,
        free: {
          ...w.free,
          left: w.free.left + dx,
          top: w.free.top + dy,
        },
      };
    });
    return { widgets: next };
  }

  if (!EQUAL_SIZE_ACTIONS.has(action)) return { widgets };

  let next = widgets.map((w) => {
    if (!selectedIds.has(w.id) || !w.free) return w;
    const f = w.free;
    switch (action) {
      case 'equalWidth':
        return { ...w, free: { ...f, width: maxW } };
      case 'equalHeight':
        return { ...w, free: { ...f, height: maxH } };
      case 'equalSize':
        return { ...w, free: { ...f, width: maxW, height: maxH } };
      default:
        return w;
    }
  });

  const layoutHint = inferSelectionLayout(next, selectedIds);

  if (action === 'equalWidth') {
    next = reflowSelectedHorizontally(next, selectedIds, maxW);
    next = clampReflowedSelection(next, selectedIds, canvasWidth, canvasHeight);
  } else if (action === 'equalHeight') {
    next = reflowSelectedVertically(next, selectedIds, maxH);
    next = clampReflowedSelection(next, selectedIds, canvasWidth, canvasHeight);
  } else if (action === 'equalSize') {
    if (layoutHint === 'column') {
      next = reflowSelectedVertically(next, selectedIds, maxH);
    } else {
      next = reflowSelectedHorizontally(next, selectedIds, maxW);
    }
    next = clampReflowedSelection(next, selectedIds, canvasWidth, canvasHeight);
  }

  return {
    widgets: next,
    overlapWarning: resolveAlignWarnings(next, selectedIds, action),
  };
}

/** 扩展选中集：同 groupId 的组件一并移动 */
export function expandSelectionByGroup(
  widgets: DashboardWidget[],
  selectedIds: Set<string>,
): Set<string> {
  const groupIds = new Set<string>();
  for (const w of widgets) {
    if (selectedIds.has(w.id) && w.groupId) groupIds.add(w.groupId);
  }
  if (!groupIds.size) return selectedIds;
  const expanded = new Set(selectedIds);
  for (const w of widgets) {
    if (w.groupId && groupIds.has(w.groupId)) expanded.add(w.id);
  }
  return expanded;
}

export function isFreePositionMode(layout?: DashboardLayout | null): boolean {
  return layout?.positionMode === 'free';
}

export function resolveMoveUnit(layout?: DashboardLayout | null): number {
  const unit = layout?.grid?.moveUnit;
  return typeof unit === 'number' && unit > 0 ? unit : DEFAULT_FREE_MOVE_UNIT;
}

export function snapFreeValue(value: number, fine: boolean, moveUnit: number): number {
  const unit = fine ? 1 : moveUnit;
  return Math.round(value / unit) * unit;
}

function gridMetrics(layout: DashboardLayout, canvasWidth: number) {
  const margin = layout.grid?.margin ?? [8, 8];
  const cols = layout.grid?.cols ?? 12;
  const rowHeight = resolveGridRowHeight(layout, canvasWidth);
  const colWidth = gridColWidth(canvasWidth, cols, margin);
  return { margin, cols, rowHeight, colWidth };
}

/** react-grid-layout 像素公式 → 自由矩形 */
export function gridWidgetToFreeRect(
  widget: DashboardWidget,
  layout: DashboardLayout,
  canvasWidth: number,
): WidgetFreeRect {
  const { margin, rowHeight, colWidth } = gridMetrics(layout, canvasWidth);
  const w = widget.w;
  const h = widget.h;
  return {
    left: margin[0] + widget.x * (colWidth + margin[0]),
    top: margin[1] + widget.y * (rowHeight + margin[1]),
    width: w * colWidth + Math.max(0, w - 1) * margin[0],
    height: h * rowHeight + Math.max(0, h - 1) * margin[1],
    zIndex: widget.free?.zIndex,
  };
}

/** 自由矩形 → 栅格坐标（向后端兼容 x/y/w/h） */
export function freeRectToGrid(
  rect: WidgetFreeRect,
  layout: DashboardLayout,
  canvasWidth: number,
): Pick<DashboardWidget, 'x' | 'y' | 'w' | 'h'> {
  const { margin, cols, rowHeight, colWidth } = gridMetrics(layout, canvasWidth);
  const x = Math.max(
    0,
    Math.min(
      cols - 1,
      Math.round((rect.left - margin[0]) / (colWidth + margin[0])),
    ),
  );
  const y = Math.max(0, Math.round((rect.top - margin[1]) / (rowHeight + margin[1])));
  const w = Math.max(1, Math.min(cols - x, Math.round((rect.width + margin[0]) / (colWidth + margin[0]))));
  const h = Math.max(1, Math.round((rect.height + margin[1]) / (rowHeight + margin[1])));
  return { x, y, w, h };
}

export function defaultWidgetFreeSize(
  type: string,
  layout: DashboardLayout,
  canvasWidth: number,
  chart?: ChartItem | null,
): Pick<WidgetFreeRect, 'width' | 'height'> {
  if (type === 'chart' && chart && isKpiChart(chart)) {
    const bounds = resolveKpiWidgetBounds(chart.config);
    return gridWidgetToFreeRect(
      { id: '', type: 'chart', x: 0, y: 0, w: bounds.defaultW, h: bounds.defaultH },
      layout,
      canvasWidth,
    );
  }
  const { w: defaultW, h: defaultH } = defaultWidgetSize(type);
  return gridWidgetToFreeRect(
    { id: '', type, x: 0, y: 0, w: defaultW, h: defaultH },
    layout,
    canvasWidth,
  );
}

/** 自由布局像素缩放下限（1px），仅防止缩为 0 */
export const FREE_RESIZE_MIN_PX = 1;

export function widgetMinFreeSize(
  _widget: DashboardWidget,
  _layout: DashboardLayout,
  _canvasWidth: number,
  _chart?: ChartItem | null,
): Pick<WidgetFreeRect, 'width' | 'height'> {
  return { width: FREE_RESIZE_MIN_PX, height: FREE_RESIZE_MIN_PX };
}

export function snapFreeRect(
  rect: WidgetFreeRect,
  fine: boolean,
  moveUnit: number,
  minSize?: Pick<WidgetFreeRect, 'width' | 'height'>,
): WidgetFreeRect {
  const unit = fine ? 1 : moveUnit;
  return {
    ...rect,
    left: snapFreeValue(rect.left, fine, unit),
    top: snapFreeValue(rect.top, fine, unit),
    width: Math.max(minSize?.width ?? 1, snapFreeValue(rect.width, fine, unit)),
    height: Math.max(minSize?.height ?? 1, snapFreeValue(rect.height, fine, unit)),
  };
}

/** @deprecated 使用 {@link applySelectionLayoutDelta}（mode: 'free'） */
export function applyFreeAbsoluteLayout(
  widgets: DashboardWidget[],
  primaryId: string,
  primaryRect: WidgetFreeRect,
  startPositions: Map<string, { left: number; top: number }>,
  selectedIds: Set<string>,
): DashboardWidget[] {
  return applySelectionLayoutDelta({
    mode: 'free',
    widgets,
    primaryId,
    primaryRect,
    startPositions,
    selectedIds,
  });
}

export function ensureWidgetFree(
  widget: DashboardWidget,
  layout: DashboardLayout,
  canvasWidth: number,
): DashboardWidget {
  const free = widget.free ?? gridWidgetToFreeRect(widget, layout, canvasWidth);
  const grid = freeRectToGrid(free, layout, canvasWidth);
  return { ...widget, ...grid, free };
}

export function syncWidgetFreeGrid(
  widget: DashboardWidget,
  layout: DashboardLayout,
  canvasWidth: number,
): DashboardWidget {
  if (!widget.free) return widget;
  return { ...widget, ...freeRectToGrid(widget.free, layout, canvasWidth) };
}

export function stackBottomPx(widgets: DashboardWidget[]): number {
  return widgets.reduce((max, w) => {
    const top = w.free?.top ?? 0;
    const height = w.free?.height ?? 0;
    return Math.max(max, top + height);
  }, 0);
}

export function resolveFreePlacement(
  layout: DashboardLayout,
  stackWidgets: DashboardWidget[],
  canvasWidth: number,
  type: string,
  placement?: { x: number; y: number; freeLeft?: number; freeTop?: number },
  chart?: ChartItem | null,
): WidgetFreeRect {
  const size = defaultWidgetFreeSize(type, layout, canvasWidth, chart);
  if (placement && placement.freeLeft != null && placement.freeTop != null) {
    return {
      left: Math.max(0, placement.freeLeft),
      top: Math.max(0, placement.freeTop),
      width: size.width,
      height: size.height,
    };
  }
  if (placement) {
    const { margin, rowHeight, colWidth } = gridMetrics(layout, canvasWidth);
    return {
      left: margin[0] + placement.x * (colWidth + margin[0]),
      top: margin[1] + placement.y * (rowHeight + margin[1]),
      width: size.width,
      height: size.height,
    };
  }
  return {
    left: FREE_CANVAS_PADDING,
    top: stackBottomPx(stackWidgets) + FREE_CANVAS_PADDING,
    width: size.width,
    height: size.height,
  };
}

/** 自由画布落位：解析 free 矩形并同步栅格字段（insertWidget / widgetActions 共用）。 */
export function applyFreeWidgetPlacement(
  widget: DashboardWidget,
  layoutConfig: DashboardLayout,
  layoutMode: 'desktop' | 'mobile',
  placement: GridPlacement | undefined,
  canvasWidth: number,
  chart?: ChartItem | null,
): DashboardWidget {
  const stackWidgets = getFreeStackSiblings(layoutConfig, layoutMode, placement);
  const free = resolveFreePlacement(
    layoutConfig,
    stackWidgets,
    canvasWidth,
    widget.type,
    placement ?? { x: widget.x, y: widget.y },
    chart,
  );
  return ensureWidgetFree({ ...widget, free }, layoutConfig, canvasWidth);
}

export function pointerToFreePlacement(
  clientX: number,
  clientY: number,
  containerEl: HTMLElement,
  _canvasWidth: number,
  widgetSize: Pick<WidgetFreeRect, 'width' | 'height'>,
  padding = FREE_CANVAS_PADDING,
): Pick<WidgetFreeRect, 'left' | 'top'> {
  const rect = containerEl.getBoundingClientRect();
  const left = Math.max(0, clientX - rect.left - padding - widgetSize.width / 2);
  const top = Math.max(0, clientY - rect.top - padding - widgetSize.height / 2);
  return { left, top };
}

export function ensureLayoutFreeWidgets(
  layout: DashboardLayout,
  canvasWidth: number,
): DashboardLayout {
  const mapWidgets = (widgets: DashboardWidget[]) =>
    widgets.map((w) => ensureWidgetFree(w, layout, canvasWidth));

  function mapTabWithNested(w: DashboardWidget): DashboardWidget {
    if (w.type !== 'tab' || !w.config) return w;
    const cfg = w.config as { tabs?: { key: string; label: string; widgets?: DashboardWidget[] }[] };
    return {
      ...w,
      config: {
        ...cfg,
        tabs: (cfg.tabs ?? []).map((tab) => ({
          ...tab,
          widgets: tab.widgets ? mapWidgets(tab.widgets).map(mapTabWithNested) : tab.widgets,
        })),
      },
    };
  }

  const widgets = mapWidgets(layout.widgets ?? []).map(mapTabWithNested);
  const mobileWidgets = layout.mobile?.widgets
    ? mapWidgets(layout.mobile.widgets).map(mapTabWithNested)
    : layout.mobile?.widgets;

  return {
    ...layout,
    widgets,
    mobile: mobileWidgets
      ? { ...layout.mobile, widgets: mobileWidgets }
      : layout.mobile,
  };
}

export function convertLayoutToFree(
  layout: DashboardLayout,
  canvasWidth: number,
): DashboardLayout {
  return ensureLayoutFreeWidgets({ ...layout, positionMode: 'free' }, canvasWidth);
}

export function convertLayoutToGrid(
  layout: DashboardLayout,
  canvasWidth: number,
): DashboardLayout {
  const sync = (widgets: DashboardWidget[]) =>
    widgets.map((w) => {
      const next = syncWidgetFreeGrid(ensureWidgetFree(w, layout, canvasWidth), layout, canvasWidth);
      const { free: _free, ...rest } = next;
      return rest;
    });

  const widgets = sync(layout.widgets ?? []).map((w) => {
    if (w.type !== 'tab' || !w.config) return w;
    const cfg = w.config as { tabs?: { key: string; label: string; widgets?: DashboardWidget[] }[] };
    return {
      ...w,
      config: {
        ...cfg,
        tabs: (cfg.tabs ?? []).map((tab) => ({
          ...tab,
          widgets: tab.widgets ? sync(tab.widgets) : tab.widgets,
        })),
      },
    };
  });

  return {
    ...layout,
    positionMode: 'grid',
    widgets,
    mobile: layout.mobile?.widgets
      ? { ...layout.mobile, widgets: sync(layout.mobile.widgets) }
      : layout.mobile,
  };
}

export function computeFreeCanvasHeight(widgets: DashboardWidget[], minHeight = 400): number {
  const bottom = stackBottomPx(widgets) + FREE_CANVAS_PADDING * 2;
  return Math.max(minHeight, bottom);
}

export function bumpWidgetZIndex(
  widgets: DashboardWidget[],
  widgetId: string,
): DashboardWidget[] {
  const maxZ = widgets.reduce((m, w) => Math.max(m, w.free?.zIndex ?? 1), 1);
  return widgets.map((w) =>
    w.id === widgetId
      ? {
          ...w,
          free: { ...(w.free ?? { left: 0, top: 0, width: 100, height: 100 }), zIndex: maxZ + 1 },
        }
      : w,
  );
}

/** 将选中组件整体置于顶层或底层，并重排 zIndex 为 1..n */
export function reorderWidgetZIndex(
  widgets: DashboardWidget[],
  targetIds: Set<string>,
  position: 'front' | 'back',
): DashboardWidget[] {
  if (!targetIds.size) return widgets;

  const sortable = widgets.filter((w) => w.free);
  const sorted = [...sortable].sort(
    (a, b) => (a.free!.zIndex ?? 1) - (b.free!.zIndex ?? 1),
  );
  const rest = sorted.filter((w) => !targetIds.has(w.id));
  const targets = sorted.filter((w) => targetIds.has(w.id));
  const ordered = position === 'front' ? [...rest, ...targets] : [...targets, ...rest];
  const rank = new Map(ordered.map((w, i) => [w.id, i + 1]));

  return widgets.map((w) => {
    if (!w.free) return w;
    const z = rank.get(w.id);
    if (z == null) return w;
    return { ...w, free: { ...w.free, zIndex: z } };
  });
}

export function offsetWidgetFreeForPaste(
  widget: DashboardWidget,
  offsetPx = FREE_PASTE_OFFSET_PX,
): DashboardWidget {
  if (!widget.free) return widget;
  return {
    ...widget,
    free: {
      ...widget.free,
      left: widget.free.left + offsetPx,
      top: widget.free.top + offsetPx,
      zIndex: undefined,
    },
  };
}

export function validateFreeLayoutGeometry(
  layout: DashboardLayout,
): { message: string }[] {
  const issues: { message: string }[] = [];
  const check = (widgets: DashboardWidget[], scope: string) => {
    for (const w of widgets) {
      const f = w.free;
      if (!f) {
        issues.push({ message: `${scope}组件 ${w.id} 缺少自由布局坐标` });
        continue;
      }
      if (f.left < 0 || f.top < 0 || f.width <= 0 || f.height <= 0) {
        issues.push({ message: `${scope}组件 ${w.id} 自由布局尺寸无效` });
      }
    }
  };
  const checkTabsDeep = (widgets: DashboardWidget[], scopePrefix: string) => {
    for (const w of widgets) {
      if (w.type !== 'tab' || !w.config) continue;
      const cfg = w.config as { tabs?: { label: string; widgets?: DashboardWidget[] }[] };
      for (const tab of cfg.tabs ?? []) {
        if (!tab.widgets?.length) continue;
        const scope = `${scopePrefix}Tab「${tab.label}」内`;
        check(tab.widgets, scope);
        checkTabsDeep(tab.widgets, scope);
      }
    }
  };
  check(layout.widgets ?? [], '');
  checkTabsDeep(layout.widgets ?? [], '');
  if (layout.mobile?.widgets?.length) {
    check(layout.mobile.widgets, '移动端');
    checkTabsDeep(layout.mobile.widgets, '移动端');
  }
  return issues;
}
