import { describe, expect, it } from 'vitest';
import type { DashboardLayout, DashboardWidget } from '../types/dashboard';
import {
  buildFreeAlignMenu,
  getAlignSelectionContext,
  inferSelectionLayout,
  isAlignActionDisabled,
} from './freeAlignConfig';

describe('inferSelectionLayout', () => {
  const base = { type: 'text' as const, x: 0, y: 0, w: 2, h: 2 };

  it('detects horizontal row layout', () => {
    const widgets: DashboardWidget[] = [
      { ...base, id: 'a', free: { left: 10, top: 50, width: 80, height: 40 } },
      { ...base, id: 'b', free: { left: 220, top: 55, width: 80, height: 60 } },
    ];
    expect(inferSelectionLayout(widgets, new Set(['a', 'b']))).toBe('row');
  });

  it('detects vertical column layout', () => {
    const widgets: DashboardWidget[] = [
      { ...base, id: 'a', free: { left: 50, top: 20, width: 80, height: 40 } },
      { ...base, id: 'b', free: { left: 55, top: 200, width: 90, height: 50 } },
    ];
    expect(inferSelectionLayout(widgets, new Set(['a', 'b']))).toBe('column');
  });

  it('disables relLeft on row layout', () => {
    expect(isAlignActionDisabled('relLeft', 'row')).toBe(true);
    expect(isAlignActionDisabled('relLeft', 'column')).toBe(false);
  });

  it('buildFreeAlignMenu marks risky items disabled', () => {
    const items = buildFreeAlignMenu(() => () => {}, {
      layoutHint: 'row',
      selectionCount: 2,
    });
    const relative = items?.find((g) => g && 'label' in g && g.label === '选区内对齐与分布');
    const relLeft = relative && 'children' in relative
      ? relative.children?.find((c) => c && 'key' in c && c.key === 'relLeft')
      : null;
    expect(relLeft && 'disabled' in relLeft && relLeft.disabled).toBe(true);
  });

  it('getAlignSelectionContext resolves scoped widgets', () => {
    const layout: DashboardLayout = {
      positionMode: 'free',
      widgets: [
        { ...base, id: 'a', free: { left: 10, top: 50, width: 80, height: 40 } },
        { ...base, id: 'b', free: { left: 220, top: 55, width: 80, height: 60 } },
      ],
    };
    const ctx = getAlignSelectionContext(layout, ['a', 'b'], 'desktop');
    expect(ctx?.layoutHint).toBe('row');
    expect(ctx?.selectionCount).toBe(2);
  });
});
