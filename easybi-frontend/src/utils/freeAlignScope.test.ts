import { describe, expect, it } from 'vitest';
import type { DashboardLayout } from '../types/dashboard';
import {
  clampGroupDelta,
  resolveAlignCanvasBounds,
  validateAlignSelectionScope,
} from './freeAlignScope';

const layout: DashboardLayout = {
  positionMode: 'free',
  grid: { cols: 12, rowHeight: 30, margin: [8, 8], designWidth: 1200, designHeight: 600 },
  widgets: [
    {
      id: 'tab-1',
      type: 'tab',
      x: 0,
      y: 0,
      w: 6,
      h: 4,
      free: { left: 0, top: 0, width: 500, height: 300 },
      config: {
        tabs: [
          {
            key: 'a',
            label: 'A',
            widgets: [{ id: 'inner-1', type: 'text', x: 0, y: 0, w: 2, h: 2, free: { left: 10, top: 10, width: 80, height: 40 } }],
          },
        ],
      },
    },
    { id: 'root-1', type: 'text', x: 0, y: 0, w: 2, h: 2, free: { left: 0, top: 0, width: 80, height: 40 } },
  ],
};

describe('freeAlignScope', () => {
  it('rejects cross-scope multi-select', () => {
    const result = validateAlignSelectionScope(layout, ['root-1', 'inner-1'], 'desktop');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain('不能跨');
  });

  it('uses tab inner width for tab scope', () => {
    const bounds = resolveAlignCanvasBounds(layout, {
      kind: 'tab',
      tabWidgetId: 'tab-1',
      tabKey: 'a',
    });
    expect(bounds.width).toBe(500 - 16);
    expect(bounds.height).toBe(300 - 48);
  });

  it('clampGroupDelta keeps group intact at left edge', () => {
    const { dx } = clampGroupDelta(
      { left: 100, right: 260, top: 50, bottom: 90 },
      -120,
      0,
      300,
      400,
    );
    expect(dx).toBe(-92);
    expect(100 + dx).toBe(8);
  });
});
