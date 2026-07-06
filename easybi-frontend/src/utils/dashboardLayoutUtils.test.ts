import { describe, expect, it } from 'vitest';
import {
  applyLayoutDeltaToSelection,
  buildLayoutInteractionFingerprint,
  flattenWidgetsFromRoots,
  normalizeLayoutMode,
  resolveGridRowHeight,
  resolveViewerGridWidth,
  snapLayoutItems,
  validateLayoutGeometry,
  viewerGridCentered,
  widgetMinSize,
} from './dashboardLayoutUtils';
import { applySelectionLayoutDelta } from './widgetSelectionDelta';
import type { DashboardLayout, DashboardWidget } from '../types/dashboard';

describe('dashboardLayoutUtils', () => {
  it('resolveGridRowHeight scales with container when rowHeightRatio is set', () => {
    const layout: DashboardLayout = {
      grid: { cols: 12, rowHeight: 30, margin: [8, 8], rowHeightRatio: 0.5 },
      widgets: [],
    };
    const narrow = resolveGridRowHeight(layout, 600);
    const wide = resolveGridRowHeight(layout, 1200);
    expect(wide).toBeGreaterThan(narrow);
    expect(wide / narrow).toBeCloseTo(2, 0);
  });

  it('resolveGridRowHeight uses fixed rowHeight without rowHeightRatio', () => {
    const layout: DashboardLayout = {
      grid: { cols: 12, rowHeight: 30, margin: [8, 8] },
      widgets: [],
    };
    expect(resolveGridRowHeight(layout, 600)).toBe(30);
    expect(resolveGridRowHeight(layout, 1200)).toBe(30);
  });

  it('resolveViewerGridWidth uses full width when rowHeightRatio is set', () => {
    const layout: DashboardLayout = {
      grid: { cols: 12, rowHeight: 30, designWidth: 880, rowHeightRatio: 0.4 },
      widgets: [],
    };
    expect(resolveViewerGridWidth(1200, layout)).toBe(1200);
    expect(viewerGridCentered(1200, 1200, layout)).toBe(false);
  });

  it('resolveViewerGridWidth uses saved design width when container is wider', () => {
    const layout: DashboardLayout = {
      grid: { cols: 12, rowHeight: 30, designWidth: 880 },
      widgets: [],
    };
    expect(resolveViewerGridWidth(1200, layout)).toBe(880);
    expect(resolveViewerGridWidth(700, layout)).toBe(700);
    expect(resolveViewerGridWidth(1200, undefined)).toBe(1200);
  });

  it('viewerGridCentered when design width is narrower than container', () => {
    const layout: DashboardLayout = {
      grid: { cols: 12, rowHeight: 30, designWidth: 880 },
      widgets: [],
    };
    expect(viewerGridCentered(1200, 880, layout)).toBe(true);
    expect(viewerGridCentered(880, 880, layout)).toBe(false);
    expect(viewerGridCentered(1200, 1200, { grid: { cols: 12, rowHeight: 30 }, widgets: [] })).toBe(
      false,
    );
  });

  it('normalizeLayoutMode falls back to desktop when mobile widgets empty', () => {
    const layout: DashboardLayout = {
      grid: { cols: 12, rowHeight: 30 },
      widgets: [{ id: 'a', type: 'text', x: 0, y: 0, w: 4, h: 2 }],
    };
    expect(normalizeLayoutMode(layout, 'mobile')).toBe('desktop');
    expect(normalizeLayoutMode(layout, 'desktop')).toBe('desktop');
  });

  it('widgetMinSize returns uniform resize floor', () => {
    expect(widgetMinSize('filter')).toEqual({ minW: 1, minH: 1 });
    expect(widgetMinSize('chart')).toEqual({ minW: 1, minH: 1 });
  });

  it('snapLayoutItems aligns nearby edges', () => {
    const layout = [
      { i: 'a', x: 0, y: 0, w: 4, h: 2 },
      { i: 'b', x: 4, y: 0, w: 4, h: 2 },
    ];
    const { layout: next } = snapLayoutItems(layout, 12, 0.5);
    expect(next[1].x).toBe(4);
  });

  it('applyLayoutDeltaToSelection moves selection together', () => {
    const widgets: DashboardWidget[] = [
      { id: 'a', type: 'text', x: 0, y: 0, w: 2, h: 2 },
      { id: 'b', type: 'text', x: 4, y: 0, w: 2, h: 2 },
    ];
    const viaWrapper = applyLayoutDeltaToSelection(
      widgets,
      [{ i: 'a', x: 1, y: 1, w: 2, h: 2 }],
      widgets,
      new Set(['a', 'b']),
    );
    const viaUnified = applySelectionLayoutDelta({
      mode: 'grid',
      widgets,
      layoutDelta: [{ i: 'a', x: 1, y: 1, w: 2, h: 2 }],
      previousWidgets: widgets,
      selectedIds: new Set(['a', 'b']),
    });
    expect(viaWrapper).toEqual(viaUnified);
  });

  it('validateLayoutGeometry detects overlap in same canvas', () => {
    const layout: DashboardLayout = {
      grid: { cols: 12, rowHeight: 30 },
      widgets: [
        { id: 'a', type: 'text', x: 0, y: 0, w: 4, h: 2 },
        { id: 'b', type: 'text', x: 2, y: 0, w: 4, h: 2 },
      ],
    };
    const issues = validateLayoutGeometry(layout);
    expect(issues.some((i) => i.message.includes('重叠'))).toBe(true);
  });

  it('flattenWidgetsFromRoots collects nested tab widgets deeply', () => {
    const roots = [
      {
        id: 'tab-outer',
        type: 'tab',
        x: 0,
        y: 0,
        w: 12,
        h: 8,
        config: {
          tabs: [
            {
              key: 'p1',
              label: 'P1',
              widgets: [
                {
                  id: 'tab-inner',
                  type: 'tab',
                  x: 0,
                  y: 0,
                  w: 12,
                  h: 4,
                  config: {
                    tabs: [
                      {
                        key: 'c1',
                        label: 'C1',
                        widgets: [{ id: 'w-deep', type: 'chart', x: 0, y: 0, w: 4, h: 4 }],
                      },
                    ],
                  },
                },
              ],
            },
          ],
        },
      },
    ] as DashboardWidget[];
    const flat = flattenWidgetsFromRoots(roots);
    expect(flat.some((w) => w.id === 'w-deep')).toBe(true);
    expect(flat.some((w) => w.id === 'tab-inner')).toBe(true);
  });

  it('buildLayoutInteractionFingerprint ignores cosmetic filter label changes', () => {
    const base: DashboardLayout = {
      widgets: [
        {
          id: 'f1',
          type: 'filter',
          x: 0,
          y: 0,
          w: 4,
          h: 2,
          config: { fieldName: 'region', label: 'Region A', datasetId: 'ds-1' },
        },
      ],
    };
    const relabeled: DashboardLayout = {
      widgets: [
        {
          ...base.widgets![0],
          config: { fieldName: 'region', label: 'Region B', datasetId: 'ds-1' },
        },
      ],
    };
    expect(buildLayoutInteractionFingerprint(base)).toBe(
      buildLayoutInteractionFingerprint(relabeled),
    );
  });
});
