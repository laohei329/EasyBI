import { describe, expect, it } from 'vitest';
import type { DashboardLayout, DashboardWidget } from '../types/dashboard';
import {
  convertLayoutToFree,
  convertLayoutToGrid,
  FREE_PASTE_OFFSET_PX,
  gridWidgetToFreeRect,
  isFreePositionMode,
  offsetWidgetFreeForPaste,
  applyFreeAlignAction,
  reorderWidgetZIndex,
  snapFreeRect,
  snapFreeRectToPeers,
  snapFreeValue,
  widgetMinFreeSize,
} from './layoutFree';

const layout: DashboardLayout = {
  positionMode: 'grid',
  grid: { cols: 12, rowHeight: 30, margin: [8, 8] },
  widgets: [],
};

describe('layoutFree', () => {
  it('detects free position mode', () => {
    expect(isFreePositionMode({ ...layout, positionMode: 'free' })).toBe(true);
    expect(isFreePositionMode(layout)).toBe(false);
  });

  it('snaps values to move unit', () => {
    expect(snapFreeValue(12, false, 5)).toBe(10);
    expect(snapFreeValue(12, true, 5)).toBe(12);
  });

  it('converts grid widget to pixel rect', () => {
    const widget: DashboardWidget = {
      id: 'w1',
      type: 'chart',
      x: 2,
      y: 1,
      w: 4,
      h: 3,
    };
    const rect = gridWidgetToFreeRect(widget, layout, 1200);
    expect(rect.left).toBeGreaterThan(0);
    expect(rect.width).toBeGreaterThan(100);
    expect(rect.height).toBeGreaterThan(60);
  });

  it('reorders z-index for front and back', () => {
    const widgets = [
      {
        id: 'a',
        type: 'text',
        x: 0,
        y: 0,
        w: 2,
        h: 1,
        free: { left: 0, top: 0, width: 100, height: 40, zIndex: 1 },
      },
      {
        id: 'b',
        type: 'text',
        x: 2,
        y: 0,
        w: 2,
        h: 1,
        free: { left: 120, top: 0, width: 100, height: 40, zIndex: 2 },
      },
    ] as DashboardWidget[];
    const front = reorderWidgetZIndex(widgets, new Set(['a']), 'front');
    expect(front.find((w) => w.id === 'a')?.free?.zIndex).toBe(2);
    const back = reorderWidgetZIndex(widgets, new Set(['b']), 'back');
    expect(back.find((w) => w.id === 'b')?.free?.zIndex).toBe(1);
  });

  it('widgetMinFreeSize uses 1px floor for all types', () => {
    const widget: DashboardWidget = {
      id: 'k1',
      type: 'chart',
      x: 0,
      y: 0,
      w: 3,
      h: 3,
      minW: 3,
      minH: 4,
      refId: 'c1',
    };
    const chart = {
      id: 'c1',
      widgetId: 'k1',
      datasetId: 'ds',
      chartType: 'kpi' as const,
      title: 'KPI',
      config: { chartType: 'kpi' as const, kpiCompare: { enabled: true, type: 'mom' as const, period: 'day' as const, dateField: 'd' } },
    };
    const mins = widgetMinFreeSize(widget, layout, 1200, chart);
    expect(mins).toEqual({ width: 1, height: 1 });
  });

  it('offsets free rect on paste', () => {
    const widget: DashboardWidget = {
      id: 'w1',
      type: 'chart',
      x: 0,
      y: 0,
      w: 4,
      h: 3,
      free: { left: 10, top: 20, width: 200, height: 120, zIndex: 3 },
    };
    const next = offsetWidgetFreeForPaste(widget, FREE_PASTE_OFFSET_PX);
    expect(next.free?.left).toBe(26);
    expect(next.free?.top).toBe(36);
    expect(next.free?.zIndex).toBeUndefined();
  });

  it('round-trips grid -> free -> grid', () => {
    const source: DashboardLayout = {
      ...layout,
      widgets: [
        { id: 'w1', type: 'text', x: 0, y: 0, w: 4, h: 2 },
        { id: 'w2', type: 'chart', x: 4, y: 0, w: 6, h: 4, refId: 'c1' },
      ],
    };
    const free = convertLayoutToFree(source, 1200);
    expect(free.positionMode).toBe('free');
    expect(free.widgets[0]?.free).toBeDefined();
    const grid = convertLayoutToGrid(free, 1200);
    expect(grid.positionMode).toBe('grid');
    expect(grid.widgets[0]?.free).toBeUndefined();
    expect(grid.widgets[0]?.x).toBe(0);
  });

  it('hcenter keeps horizontal gap between row widgets', () => {
    const widgets: DashboardWidget[] = [
      {
        id: 'a',
        type: 'text',
        x: 0,
        y: 0,
        w: 2,
        h: 2,
        free: { left: 100, top: 50, width: 80, height: 40 },
      },
      {
        id: 'b',
        type: 'text',
        x: 0,
        y: 0,
        w: 2,
        h: 2,
        free: { left: 220, top: 50, width: 80, height: 40 },
      },
    ];
    const { widgets: next } = applyFreeAlignAction(widgets, new Set(['a', 'b']), 'hcenter', 1200, 400);
    const a = next.find((w) => w.id === 'a')!.free!;
    const b = next.find((w) => w.id === 'b')!.free!;
    expect(b.left - (a.left + a.width)).toBe(40);
    expect(a.top).toBe(50);
    expect(b.top).toBe(50);
  });

  it('group clamp preserves gap when hcenter overflows left', () => {
    const widgets: DashboardWidget[] = [
      {
        id: 'a',
        type: 'text',
        x: 0,
        y: 0,
        w: 2,
        h: 2,
        free: { left: 10, top: 50, width: 80, height: 40 },
      },
      {
        id: 'b',
        type: 'text',
        x: 0,
        y: 0,
        w: 2,
        h: 2,
        free: { left: 130, top: 50, width: 80, height: 40 },
      },
    ];
    const { widgets: next } = applyFreeAlignAction(widgets, new Set(['a', 'b']), 'hcenter', 400, 400);
    const a = next.find((w) => w.id === 'a')!.free!;
    const b = next.find((w) => w.id === 'b')!.free!;
    expect(b.left - (a.left + a.width)).toBe(40);
    expect(a.left).toBeGreaterThanOrEqual(8);
    expect(b.left + b.width).toBeLessThanOrEqual(392);
  });

  it('distributeH spaces varied widths evenly', () => {
    const widgets: DashboardWidget[] = [
      {
        id: 'a',
        type: 'text',
        x: 0,
        y: 0,
        w: 2,
        h: 2,
        free: { left: 10, top: 20, width: 60, height: 30 },
      },
      {
        id: 'b',
        type: 'text',
        x: 0,
        y: 0,
        w: 2,
        h: 2,
        free: { left: 200, top: 40, width: 100, height: 50 },
      },
      {
        id: 'c',
        type: 'text',
        x: 0,
        y: 0,
        w: 2,
        h: 2,
        free: { left: 400, top: 10, width: 80, height: 40 },
      },
    ];
    const { widgets: next } = applyFreeAlignAction(
      widgets,
      new Set(['a', 'b', 'c']),
      'distributeH',
      1200,
      600,
    );
    const sorted = next
      .filter((w) => w.free)
      .sort((a, b) => a.free!.left - b.free!.left);
    const gap1 = sorted[1].free!.left - (sorted[0].free!.left + sorted[0].free!.width);
    const gap2 = sorted[2].free!.left - (sorted[1].free!.left + sorted[1].free!.width);
    expect(Math.abs(gap1 - gap2)).toBeLessThan(0.01);
    expect(sorted[0].free!.left).toBe(10);
    expect(sorted[2].free!.left + sorted[2].free!.width).toBe(480);
  });

  it('relTop aligns tops without changing horizontal positions', () => {
    const widgets: DashboardWidget[] = [
      {
        id: 'a',
        type: 'text',
        x: 0,
        y: 0,
        w: 2,
        h: 2,
        free: { left: 10, top: 30, width: 80, height: 40 },
      },
      {
        id: 'b',
        type: 'text',
        x: 0,
        y: 0,
        w: 2,
        h: 2,
        free: { left: 200, top: 80, width: 120, height: 60 },
      },
    ];
    const { widgets: next } = applyFreeAlignAction(
      widgets,
      new Set(['a', 'b']),
      'relTop',
      1200,
      600,
    );
    const a = next.find((w) => w.id === 'a')!.free!;
    const b = next.find((w) => w.id === 'b')!.free!;
    expect(a.top).toBe(30);
    expect(b.top).toBe(30);
    expect(a.left).toBe(10);
    expect(b.left).toBe(200);
  });

  it('relMiddle vertically centers row widgets without changing left', () => {
    const widgets: DashboardWidget[] = [
      {
        id: 'a',
        type: 'text',
        x: 0,
        y: 0,
        w: 2,
        h: 2,
        free: { left: 10, top: 20, width: 80, height: 40 },
      },
      {
        id: 'b',
        type: 'text',
        x: 0,
        y: 0,
        w: 2,
        h: 2,
        free: { left: 200, top: 60, width: 80, height: 80 },
      },
    ];
    const { widgets: next } = applyFreeAlignAction(
      widgets,
      new Set(['a', 'b']),
      'relMiddle',
      1200,
      600,
    );
    const a = next.find((w) => w.id === 'a')!.free!;
    const b = next.find((w) => w.id === 'b')!.free!;
    expect(a.left).toBe(10);
    expect(b.left).toBe(200);
    expect(a.top + a.height / 2).toBeCloseTo(b.top + b.height / 2, 1);
  });

  it('equalHeight reflows vertically with gap', () => {
    const widgets: DashboardWidget[] = [
      {
        id: 'a',
        type: 'text',
        x: 0,
        y: 0,
        w: 2,
        h: 2,
        free: { left: 10, top: 20, width: 80, height: 30 },
      },
      {
        id: 'b',
        type: 'text',
        x: 0,
        y: 0,
        w: 2,
        h: 2,
        free: { left: 10, top: 120, width: 80, height: 50 },
      },
    ];
    const { widgets: next } = applyFreeAlignAction(
      widgets,
      new Set(['a', 'b']),
      'equalHeight',
      1200,
      600,
    );
    const a = next.find((w) => w.id === 'a')!.free!;
    const b = next.find((w) => w.id === 'b')!.free!;
    expect(a.height).toBe(50);
    expect(b.height).toBe(50);
    expect(b.top).toBe(a.top + a.height + 8);
  });

  it('distributeH uses min gap reflow when content overflows span', () => {
    const widgets: DashboardWidget[] = [
      {
        id: 'a',
        type: 'text',
        x: 0,
        y: 0,
        w: 2,
        h: 2,
        free: { left: 10, top: 20, width: 100, height: 40 },
      },
      {
        id: 'b',
        type: 'text',
        x: 0,
        y: 0,
        w: 2,
        h: 2,
        free: { left: 105, top: 20, width: 100, height: 40 },
      },
    ];
    const { widgets: next, overlapWarning } = applyFreeAlignAction(
      widgets,
      new Set(['a', 'b']),
      'distributeH',
      1200,
      600,
    );
    const a = next.find((w) => w.id === 'a')!.free!;
    const b = next.find((w) => w.id === 'b')!.free!;
    expect(b.left).toBe(a.left + a.width + 8);
    expect(overlapWarning).toContain('最小间距');
  });

  it('spreadH distributes across canvas width', () => {
    const widgets: DashboardWidget[] = [
      {
        id: 'a',
        type: 'text',
        x: 0,
        y: 0,
        w: 2,
        h: 2,
        free: { left: 100, top: 20, width: 80, height: 40 },
      },
      {
        id: 'b',
        type: 'text',
        x: 0,
        y: 0,
        w: 2,
        h: 2,
        free: { left: 500, top: 20, width: 80, height: 40 },
      },
    ];
    const canvasWidth = 400;
    const pad = 8;
    const { widgets: next } = applyFreeAlignAction(
      widgets,
      new Set(['a', 'b']),
      'spreadH',
      canvasWidth,
      600,
    );
    const sorted = next
      .filter((w) => w.free)
      .sort((a, b) => a.free!.left - b.free!.left);
    expect(sorted[0].free!.left).toBe(pad);
    expect(sorted[1].free!.left + sorted[1].free!.width).toBe(canvasWidth - pad);
    const gap = sorted[1].free!.left - (sorted[0].free!.left + sorted[0].free!.width);
    expect(gap).toBeGreaterThan(0);
  });

  it('equalWidth reflows with gap and avoids overlap', () => {
    const widgets: DashboardWidget[] = [
      {
        id: 'a',
        type: 'text',
        x: 0,
        y: 0,
        w: 2,
        h: 2,
        free: { left: 10, top: 50, width: 60, height: 40 },
      },
      {
        id: 'b',
        type: 'text',
        x: 0,
        y: 0,
        w: 2,
        h: 2,
        free: { left: 100, top: 50, width: 90, height: 40 },
      },
    ];
    const { widgets: next, overlapWarning } = applyFreeAlignAction(
      widgets,
      new Set(['a', 'b']),
      'equalWidth',
      1200,
      600,
    );
    expect(overlapWarning).toBeUndefined();
    const a = next.find((w) => w.id === 'a')!.free!;
    const b = next.find((w) => w.id === 'b')!.free!;
    expect(a.width).toBe(90);
    expect(b.width).toBe(90);
    expect(b.left).toBe(a.left + a.width + 8);
  });

  it('snaps free rect to peer left edge', () => {
    const peers: DashboardWidget[] = [
      {
        id: 'a',
        type: 'text',
        x: 0,
        y: 0,
        w: 2,
        h: 2,
        free: { left: 100, top: 50, width: 80, height: 40 },
      },
    ];
    const { rect, guides } = snapFreeRectToPeers(
      { left: 103, top: 80, width: 60, height: 30 },
      'b',
      peers,
      { snapEnabled: true, canvasWidth: 1200 },
    );
    expect(rect.left).toBe(100);
    expect(guides.some((g) => g.orientation === 'vertical' && g.position === 100)).toBe(true);
  });
});
