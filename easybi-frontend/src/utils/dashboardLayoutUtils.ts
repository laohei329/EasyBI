import type { Layout } from 'react-grid-layout/legacy';
import type { ChartItem, DashboardLayout, DashboardWidget, FilterConfig, TabConfig } from '../types/dashboard';
import { applySelectionLayoutDelta } from './widgetSelectionDelta';
import { parseFilterConfig, parseTabConfig } from './widgetConfig';
import { patchTabPaneInLayout, stripTabPaneLegacyFields } from './tabLayoutUtils';

export { patchTabPaneInLayout, stripTabPaneLegacyFields } from './tabLayoutUtils';

export const COMPONENT_DRAG_MIME = 'application/x-easybi-component';

export type ComponentDropKind =
  | 'chart'
  | 'filter'
  | 'text'
  | 'image'
  | 'divider'
  | 'web'
  | 'tab';

export interface ComponentDropPayload {
  kind: ComponentDropKind;
  chartType?: string;
  datasetId?: string;
  label?: string;
  configPatch?: Record<string, unknown>;
  filterConfig?: Record<string, unknown>;
  textConfig?: Record<string, unknown>;
}

export interface GridPlacement {
  x: number;
  y: number;
  tabWidgetId?: string;
  tabKey?: string;
  /** 自由模式落点（px，相对画布） */
  freeLeft?: number;
  freeTop?: number;
}

/** DashboardGrid 根节点 padding(8) × 2，与 GridLayout width 对齐 */
export const DASHBOARD_GRID_CONTAINER_INSET = 16;

export function measureDashboardGridContainerWidth(containerEl: HTMLElement): number {
  return Math.max(320, containerEl.clientWidth - DASHBOARD_GRID_CONTAINER_INSET);
}

export function gridColWidth(
  gridWidth: number,
  cols: number,
  margin: [number, number] = [8, 8],
): number {
  return (gridWidth - margin[0] * (cols + 1)) / cols;
}

/** 有 rowHeightRatio 时按列宽等比算行高；否则用固定 rowHeight（兼容旧布局） */
export function resolveGridRowHeight(layout: DashboardLayout, gridWidth: number): number {
  const margin = layout.grid?.margin ?? [8, 8];
  const cols = layout.grid?.cols ?? 12;
  const baseRowHeight = layout.grid?.rowHeight ?? 30;
  const ratio = layout.grid?.rowHeightRatio;
  if (typeof ratio === 'number' && ratio > 0 && gridWidth > 0) {
    const colWidth = gridColWidth(gridWidth, cols, margin);
    return Math.max(10, Math.round(colWidth * ratio));
  }
  return baseRowHeight;
}

/** 保存时：当前画布下行高(px) / 列宽(px) */
export function computeRowHeightRatio(gridWidth: number, layout: DashboardLayout): number {
  const margin = layout.grid?.margin ?? [8, 8];
  const cols = layout.grid?.cols ?? 12;
  const colWidth = gridColWidth(gridWidth, cols, margin);
  const rowHeight = layout.grid?.rowHeight ?? 30;
  if (colWidth <= 0) {
    return rowHeight / 60;
  }
  return rowHeight / colWidth;
}

function hasProportionalRowHeight(layout?: DashboardLayout | null): boolean {
  const ratio = layout?.grid?.rowHeightRatio;
  return typeof ratio === 'number' && ratio > 0;
}

/** 查看器：有 rowHeightRatio 时随容器缩放；否则回退 designWidth 锁定 */
export function resolveViewerGridWidth(
  measuredWidth: number,
  layout?: DashboardLayout | null,
): number {
  if (hasProportionalRowHeight(layout)) {
    return measuredWidth;
  }
  const designWidth = layout?.grid?.designWidth;
  if (typeof designWidth === 'number' && designWidth > 0) {
    return Math.min(measuredWidth, Math.max(320, Math.round(designWidth)));
  }
  return measuredWidth;
}

export function viewerGridCentered(
  containerWidth: number,
  gridWidth: number,
  layout?: DashboardLayout | null,
): boolean {
  if (hasProportionalRowHeight(layout)) {
    return false;
  }
  if (typeof layout?.grid?.designWidth !== 'number' || layout.grid.designWidth <= 0) {
    return false;
  }
  return gridWidth < containerWidth - 1;
}

export interface SnapGuideLine {
  orientation: 'vertical' | 'horizontal';
  /** 画布内像素坐标 */
  position: number;
}

/** 栅格缩放下限（1 格），仅防止缩为 0；不按组件类型限制 */
export const GRID_RESIZE_MIN = 1;

export function widgetMinSize(_type?: string): { minW: number; minH: number } {
  return { minW: GRID_RESIZE_MIN, minH: GRID_RESIZE_MIN };
}

export function withWidgetMinSizes(widget: DashboardWidget): DashboardWidget {
  return {
    ...widget,
    minW: GRID_RESIZE_MIN,
    minH: GRID_RESIZE_MIN,
  };
}

export function defaultWidgetSize(type: string): { w: number; h: number } {
  switch (type) {
    case 'chart':
      return { w: 6, h: 8 };
    case 'filter':
      return { w: 4, h: 2 };
    case 'text':
      return { w: 6, h: 2 };
    case 'image':
      return { w: 4, h: 4 };
    case 'divider':
      return { w: 12, h: 1 };
    case 'web':
      return { w: 6, h: 6 };
    case 'tab':
      return { w: 12, h: 3 };
    default:
      return { w: 4, h: 4 };
  }
}

/** 遍历所有筛选器 widget（根画布 + Tab 子画布 + mobile）。 */
export function iterateFilterWidgets(
  layout: DashboardLayout,
  fn: (widget: DashboardWidget) => void,
): void {
  for (const w of flattenLayoutWidgets(layout)) {
    if (w.type === 'filter') fn(w);
  }
}

/** 收集 widget 子树内全部组件（含 Tab 页签嵌套，含自身） */
export function collectWidgetDescendants(widget: DashboardWidget): DashboardWidget[] {
  const out: DashboardWidget[] = [widget];
  if (widget.type !== 'tab') return out;
  const cfg = parseTabConfig(widget.config);
  for (const tab of cfg.tabs ?? []) {
    for (const child of tab.widgets ?? []) {
      out.push(...collectWidgetDescendants(child));
    }
  }
  return out;
}

/** 剔除 layout 中无 chart widget 引用的 orphan charts */
export function pruneOrphanCharts(
  layout: DashboardLayout,
  charts: ChartItem[],
): ChartItem[] {
  const widgets = flattenLayoutWidgets(layout);
  const referencedChartIds = new Set(
    widgets
      .filter((w) => w.type === 'chart' && w.refId)
      .map((w) => w.refId as string),
  );
  return charts.filter((c) => referencedChartIds.has(c.id));
}

/** 从指定根 widget 列表深度展开 Tab 内嵌组件（去重，与后端 collectWidgetsDeep 对齐） */
export function flattenWidgetsFromRoots(rootWidgets: DashboardWidget[]): DashboardWidget[] {
  const collected: DashboardWidget[] = [];
  collectWidgetsDeep(rootWidgets, collected);
  const seen = new Set<string>();
  return collected.filter((w) => {
    if (seen.has(w.id)) return false;
    seen.add(w.id);
    return true;
  });
}

function collectWidgetsDeep(widgets: DashboardWidget[], out: DashboardWidget[]): void {
  for (const w of widgets) {
    out.push(w);
    if (w.type !== 'tab') continue;
    const cfg = parseTabConfig(w.config);
    for (const tab of cfg.tabs ?? []) {
      collectWidgetsDeep(tab.widgets ?? [], out);
    }
  }
}

/** 合并根画布与 Tab 页签内嵌组件（查询/校验用） */
export function flattenLayoutWidgets(layout: DashboardLayout): DashboardWidget[] {
  const root = layout.widgets ?? [];
  const mobile = layout.mobile?.widgets ?? [];
  return flattenWidgetsFromRoots([...root, ...mobile]);
}

/** 布局交互指纹：结构/位置/筛选字段变更才变化，忽略标题样式等 cosmetic 字段。 */
export function buildLayoutInteractionFingerprint(
  layout: DashboardLayout | null | undefined,
): string | null {
  if (!layout) return null;
  const entries = flattenLayoutWidgets(layout).map((w) => {
    const entry: Record<string, unknown> = {
      id: w.id,
      type: w.type,
      x: w.x,
      y: w.y,
      w: w.w,
      h: w.h,
      refId: w.refId,
    };
    if (w.type === 'filter') {
      const cfg = parseFilterConfig(w.config);
      entry.fieldName = cfg.fieldName;
      entry.datasetId = cfg.datasetId;
      entry.targetChartIds = cfg.targetChartIds;
    }
    if (w.type === 'tab') {
      const cfg = parseTabConfig(w.config);
      entry.tabKeys = (cfg.tabs ?? []).map((t) => t.key);
    }
    return entry;
  });
  entries.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  return JSON.stringify(entries);
}

/** 按 desktop/mobile 画布展开 widget（设计器联动目标列表用） */
export function flattenLayoutWidgetsForMode(
  layout: DashboardLayout,
  layoutMode: 'desktop' | 'mobile' = 'desktop',
): DashboardWidget[] {
  return flattenWidgetsFromRoots(activeLayoutWidgets(layout, layoutMode));
}

/** 在根画布 / Tab 页签 / mobile 中按 id 查找 widget */
export function findLayoutWidget(
  layout: DashboardLayout,
  widgetId: string | null | undefined,
): DashboardWidget | undefined {
  if (!widgetId) return undefined;
  return flattenLayoutWidgets(layout).find((w) => w.id === widgetId);
}

/** 在 layout 任意画布中 patch 指定 widget（含 Tab 嵌套与 mobile） */
export function patchWidgetInLayout(
  layout: DashboardLayout,
  widgetId: string,
  patch: Partial<DashboardWidget>,
): DashboardLayout {
  const apply = (w: DashboardWidget): DashboardWidget =>
    w.id === widgetId ? { ...w, ...patch } : w;

  const mapTab = (w: DashboardWidget): DashboardWidget => {
    const mapped = apply(w);
    if (mapped.type !== 'tab') return mapped;
    const cfg = parseTabConfig(mapped.config);
    return {
      ...mapped,
      config: {
        ...cfg,
        tabs: (cfg.tabs ?? []).map((tab) => ({
          ...tab,
          widgets: (tab.widgets ?? []).map((child) => mapTab(child)),
        })),
      },
    };
  };

  const next: DashboardLayout = {
    ...layout,
    widgets: (layout.widgets ?? []).map(mapTab),
  };

  if (layout.mobile?.widgets?.length) {
    next.mobile = {
      ...layout.mobile,
      widgets: layout.mobile.widgets.map(mapTab),
    };
  }

  return next;
}

function removeFromWidgetList(widgets: DashboardWidget[], widgetId: string): DashboardWidget[] {
  const mapOne = (w: DashboardWidget): DashboardWidget | null => {
    if (w.id === widgetId) return null;
    if (w.type !== 'tab') return w;
    const cfg = parseTabConfig(w.config);
    return {
      ...w,
      config: {
        ...cfg,
        tabs: (cfg.tabs ?? []).map((tab) => ({
          ...stripTabPaneLegacyFields(tab),
          widgets: (tab.widgets ?? [])
            .map(mapOne)
            .filter((child): child is DashboardWidget => child != null),
        })),
      },
    };
  };
  return widgets
    .map(mapOne)
    .filter((w): w is DashboardWidget => w != null);
}

/** 从根画布 / Tab 嵌套 / mobile 中移除 widget */
export function removeWidgetFromLayout(
  layout: DashboardLayout,
  widgetId: string,
): DashboardLayout {
  return {
    ...layout,
    widgets: removeFromWidgetList(layout.widgets ?? [], widgetId),
    mobile: layout.mobile
      ? {
          ...layout.mobile,
          widgets: removeFromWidgetList(layout.mobile.widgets ?? [], widgetId),
        }
      : layout.mobile,
  };
}

function mapLayoutWidgets(
  layout: DashboardLayout,
  mapWidget: (w: DashboardWidget) => DashboardWidget,
): DashboardLayout {
  const mapList = (widgets: DashboardWidget[]): DashboardWidget[] => widgets.map(mapOne);
  const mapOne = (w: DashboardWidget): DashboardWidget => {
    let next = w;
    if (w.type === 'tab') {
      const cfg = parseTabConfig(w.config);
      next = {
        ...w,
        config: {
          ...cfg,
          tabs: (cfg.tabs ?? []).map((tab) => ({
            ...tab,
            widgets: (tab.widgets ?? []).map(mapOne),
          })),
        },
      };
    }
    return mapWidget(next);
  };
  return {
    ...layout,
    widgets: mapList(layout.widgets ?? []),
    mobile: layout.mobile
      ? { ...layout.mobile, widgets: mapList(layout.mobile.widgets ?? []) }
      : layout.mobile,
  };
}

/** 删除 widget 后清理 linkage / 筛选器影响范围 / 级联引用 */
export function purgeLayoutReferences(
  layout: DashboardLayout,
  removedWidgetId: string,
  removedChartId?: string | null,
): DashboardLayout {
  return mapLayoutWidgets(layout, (w) => {
    let next = w;
    if (next.type === 'chart' && next.linkageOutput?.length) {
      const rules = next.linkageOutput.filter((r) => r.targetWidgetId !== removedWidgetId);
      if (rules.length !== next.linkageOutput.length) {
        next = { ...next, linkageOutput: rules.length ? rules : undefined };
      }
    }
    if (next.type === 'filter' && next.config) {
      const cfg = parseFilterConfig(next.config);
      const patch: Partial<FilterConfig> = {};
      if (cfg.targetChartIds?.length && removedChartId) {
        const targets = cfg.targetChartIds.filter((id) => id !== removedChartId);
        if (targets.length !== cfg.targetChartIds.length) {
          patch.targetChartIds = targets.length ? targets : undefined;
        }
      }
      if (cfg.cascadeFrom?.widgetId === removedWidgetId) {
        patch.cascadeFrom = undefined;
      }
      if (Object.keys(patch).length > 0) {
        next = { ...next, config: { ...cfg, ...patch } };
      }
    }
    if (next.type === 'tab') {
      const cfg = parseTabConfig(next.config);
      const tabs = (cfg.tabs ?? []).map((tab) => stripTabPaneLegacyFields(tab));
      if (JSON.stringify(tabs) !== JSON.stringify(cfg.tabs)) {
        next = { ...next, config: { ...cfg, tabs } };
      }
    }
    return next;
  });
}

/** 移动端布局为空时回退桌面，避免设计器/查看器误显空白画布。 */
export function normalizeLayoutMode(
  layout: DashboardLayout,
  layoutMode: 'desktop' | 'mobile',
): 'desktop' | 'mobile' {
  if (layoutMode === 'mobile' && (layout.mobile?.widgets?.length ?? 0) === 0) {
    return 'desktop';
  }
  return layoutMode;
}

export function activeLayoutWidgets(
  layout: DashboardLayout,
  layoutMode: 'desktop' | 'mobile' = 'desktop',
): DashboardWidget[] {
  const mode = normalizeLayoutMode(layout, layoutMode);
  if (mode === 'mobile') {
    return layout.mobile?.widgets ?? [];
  }
  return layout.widgets ?? [];
}

/** 查看器：窄屏且存在 mobile 布局时使用移动端 widgets。 */
export function viewerLayoutWidgets(
  layout: DashboardLayout,
  viewportWidth: number,
  mobileBreakpoint = 768,
): DashboardWidget[] {
  if (viewportWidth < mobileBreakpoint && (layout.mobile?.widgets?.length ?? 0) > 0) {
    return layout.mobile!.widgets;
  }
  return layout.widgets ?? [];
}

export function resolveViewerLayout(
  layout: DashboardLayout,
  viewportWidth: number,
  mobileBreakpoint = 768,
): DashboardLayout {
  const widgets = viewerLayoutWidgets(layout, viewportWidth, mobileBreakpoint);
  if (widgets === layout.widgets) return layout;
  return { ...layout, widgets };
}

export function pointerToGridCell(
  clientX: number,
  clientY: number,
  containerEl: HTMLElement,
  cols: number,
  rowHeight: number,
  margin: [number, number],
  gridWidth: number,
  padding = 8,
  widgetSize?: { w: number; h: number },
): GridPlacement {
  const rect = containerEl.getBoundingClientRect();
  const relX = clientX - rect.left - padding;
  const relY = clientY - rect.top - padding;
  const colWidth = (gridWidth - margin[0] * (cols + 1)) / cols;
  const rawX = Math.floor((relX - margin[0]) / (colWidth + margin[0]));
  const rawY = Math.floor((relY - margin[1]) / (rowHeight + margin[1]));
  const w = widgetSize?.w ?? 1;
  const x = Math.max(0, Math.min(cols - w, rawX));
  const y = Math.max(0, rawY);
  return { x, y };
}

export function snapLayoutItems(
  layout: Layout,
  cols: number,
  snapThreshold = 0.35,
): { layout: Layout; guides: SnapGuideLine[] } {
  const guides: SnapGuideLine[] = [];
  const next = layout.map((item) => ({ ...item }));

  for (let i = 0; i < next.length; i++) {
    const item = next[i];
    let bestDx = 0;
    let bestDy = 0;
    let bestDistX = snapThreshold + 1;
    let bestDistY = snapThreshold + 1;

    const edgesX = [item.x, item.x + item.w];
    const edgesY = [item.y, item.y + item.h];

    for (let j = 0; j < next.length; j++) {
      if (i === j) continue;
      const other = next[j];
      const otherEdgesX = [other.x, other.x + other.w];
      const otherEdgesY = [other.y, other.y + other.h];

      for (const ex of edgesX) {
        for (const ox of otherEdgesX) {
          const dist = Math.abs(ex - ox);
          if (dist <= snapThreshold && dist < bestDistX) {
            bestDistX = dist;
            bestDx = ox - ex;
          }
        }
      }
      for (const ey of edgesY) {
        for (const oy of otherEdgesY) {
          const dist = Math.abs(ey - oy);
          if (dist <= snapThreshold && dist < bestDistY) {
            bestDistY = dist;
            bestDy = oy - ey;
          }
        }
      }
    }

    if (bestDistX <= snapThreshold) {
      const nx = Math.max(0, Math.min(cols - item.w, item.x + bestDx));
      guides.push({ orientation: 'vertical', position: nx });
      item.x = nx;
    }
    if (bestDistY <= snapThreshold) {
      const ny = Math.max(0, item.y + bestDy);
      guides.push({ orientation: 'horizontal', position: ny });
      item.y = ny;
    }
  }

  return { layout: next, guides };
}

export function gridGuideLinesToPixels(
  guides: SnapGuideLine[],
  cols: number,
  rowHeight: number,
  margin: [number, number],
  gridWidth: number,
  padding = 8,
): SnapGuideLine[] {
  const colWidth = (gridWidth - margin[0] * (cols + 1)) / cols;
  return guides.map((g) => {
    if (g.orientation === 'vertical') {
      const gridX = g.position;
      const px = padding + margin[0] + gridX * (colWidth + margin[0]);
      return { ...g, position: px };
    }
    const gridY = g.position;
    const px = padding + margin[1] + gridY * (rowHeight + margin[1]);
    return { ...g, position: px };
  });
}

export function applyLayoutDeltaToSelection(
  widgets: DashboardWidget[],
  layoutDelta: Layout,
  previousWidgets: DashboardWidget[],
  selectedIds: Set<string>,
): DashboardWidget[] {
  return applySelectionLayoutDelta({
    mode: 'grid',
    widgets,
    layoutDelta,
    previousWidgets,
    selectedIds,
  });
}

export interface LayoutGeometryIssue {
  message: string;
}

function validateWidgetSet(
  widgets: DashboardWidget[],
  cols: number,
  issues: LayoutGeometryIssue[],
  scope: string,
) {
  for (const w of widgets) {
    if (w.x < 0 || w.y < 0) {
      issues.push({ message: `${scope}组件 ${w.id} 坐标不能为负` });
    }
    if (w.x + w.w > cols) {
      issues.push({ message: `${scope}组件 ${w.id} 超出栅格列范围（${w.x + w.w}/${cols}）` });
    }
  }
  for (let i = 0; i < widgets.length; i++) {
    for (let j = i + 1; j < widgets.length; j++) {
      const a = widgets[i];
      const b = widgets[j];
      if (rectsOverlap(a, b)) {
        issues.push({ message: `${scope}组件 ${a.id} 与 ${b.id} 区域重叠` });
      }
    }
  }
}

function validateTabWidgetsDeep(
  widgets: DashboardWidget[],
  cols: number,
  issues: LayoutGeometryIssue[],
  scopePrefix: string,
): void {
  for (const w of widgets) {
    if (w.type !== 'tab') continue;
    const cfg = parseTabConfig(w.config);
    for (const tab of cfg.tabs ?? []) {
      if (!tab.widgets?.length) continue;
      const scope = `${scopePrefix}Tab「${tab.label}」内`;
      validateWidgetSet(tab.widgets, cols, issues, scope);
      validateTabWidgetsDeep(tab.widgets, cols, issues, scope);
    }
  }
}

export function validateLayoutGeometry(
  layout: DashboardLayout,
  cols = layout.grid?.cols ?? 12,
): LayoutGeometryIssue[] {
  if (layout.positionMode === 'free') {
    return [];
  }
  const issues: LayoutGeometryIssue[] = [];

  validateWidgetSet(layout.widgets ?? [], cols, issues, '');
  validateTabWidgetsDeep(layout.widgets ?? [], cols, issues, '');

  if (layout.mobile?.widgets?.length) {
    validateWidgetSet(layout.mobile.widgets, cols, issues, '移动端');
    validateTabWidgetsDeep(layout.mobile.widgets, cols, issues, '移动端');
  }

  return issues;
}

function rectsOverlap(a: DashboardWidget, b: DashboardWidget): boolean {
  if (a.id === b.id) return false;
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function cloneWidgetsForPaste(
  widgets: DashboardWidget[],
  charts: ChartItem[],
  options: { gridOffset?: number; freeOffsetPx?: number } | number = 1,
): { widgets: DashboardWidget[]; charts: ChartItem[] } {
  const gridOffset = typeof options === 'number' ? options : (options.gridOffset ?? 1);
  const freeOffsetPx =
    typeof options === 'number' ? 16 : (options.freeOffsetPx ?? 16);
  const idMap = new Map<string, string>();
  const newCharts: ChartItem[] = [];
  const newWidgets: DashboardWidget[] = [];

  for (const w of widgets) {
    const newId = `w-${crypto.randomUUID().slice(0, 8)}`;
    idMap.set(w.id, newId);
  }

  for (const w of widgets) {
    let refId = w.refId;
    if (w.type === 'chart' && w.refId) {
      const src = charts.find((c) => c.id === w.refId);
      if (src) {
        const chartId = crypto.randomUUID();
        refId = chartId;
        newCharts.push({
          ...structuredClone(src),
          id: chartId,
          widgetId: idMap.get(w.id)!,
        });
      }
    }
    const cloned = structuredClone(w);
    newWidgets.push(
      withWidgetMinSizes({
        ...cloned,
        id: idMap.get(w.id)!,
        refId,
        x: w.x + gridOffset,
        y: w.y + gridOffset,
        free: cloned.free
          ? {
              ...cloned.free,
              left: cloned.free.left + freeOffsetPx,
              top: cloned.free.top + freeOffsetPx,
              zIndex: undefined,
            }
          : cloned.free,
        config: w.config ? structuredClone(w.config as object) : w.config,
      }),
    );
  }

  return { widgets: newWidgets, charts: newCharts };
}
