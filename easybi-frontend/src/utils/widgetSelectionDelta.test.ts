import { describe, expect, it } from 'vitest';
import type { DashboardLayout, DashboardWidget } from '../types/dashboard';
import {
  applySelectionLayoutDelta,
  shouldMultiMoveSelection,
} from './widgetSelectionDelta';

describe('shouldMultiMoveSelection', () => {
  it('requires multiple selection including primary', () => {
    expect(shouldMultiMoveSelection(new Set(['a']), 'a')).toBe(false);
    expect(shouldMultiMoveSelection(new Set(['a', 'b']), 'a')).toBe(true);
  });

  it('blocks multi move on grid resize', () => {
    expect(
      shouldMultiMoveSelection(new Set(['a', 'b']), 'a', {
        resized: true,
        blockMultiOnResize: true,
      }),
    ).toBe(false);
  });
});

describe('applySelectionLayoutDelta', () => {
  it('grid: moves selection together on drag', () => {
    const widgets: DashboardWidget[] = [
      { id: 'a', type: 'text', x: 0, y: 0, w: 2, h: 2 },
      { id: 'b', type: 'text', x: 4, y: 0, w: 2, h: 2 },
    ];
    const next = applySelectionLayoutDelta({
      mode: 'grid',
      widgets,
      layoutDelta: [{ i: 'a', x: 1, y: 1, w: 2, h: 2 }],
      previousWidgets: widgets,
      selectedIds: new Set(['a', 'b']),
    });
    expect(next.find((w) => w.id === 'a')).toMatchObject({ x: 1, y: 1 });
    expect(next.find((w) => w.id === 'b')).toMatchObject({ x: 5, y: 1 });
  });

  it('grid: does not move selection on resize', () => {
    const widgets: DashboardWidget[] = [
      { id: 'a', type: 'text', x: 0, y: 0, w: 2, h: 2 },
      { id: 'b', type: 'text', x: 4, y: 0, w: 2, h: 2 },
    ];
    const next = applySelectionLayoutDelta({
      mode: 'grid',
      widgets,
      layoutDelta: [{ i: 'a', x: 0, y: 0, w: 4, h: 2 }],
      previousWidgets: widgets,
      selectedIds: new Set(['a', 'b']),
    });
    expect(next.find((w) => w.id === 'a')).toMatchObject({ w: 4 });
    expect(next.find((w) => w.id === 'b')).toMatchObject({ x: 4, y: 0 });
  });

  it('free: applies absolute positions from drag start', () => {
    const widgets: DashboardWidget[] = [
      {
        id: 'a',
        type: 'text',
        x: 0,
        y: 0,
        w: 2,
        h: 2,
        free: { left: 10, top: 20, width: 100, height: 50 },
      },
      {
        id: 'b',
        type: 'text',
        x: 4,
        y: 0,
        w: 2,
        h: 2,
        free: { left: 200, top: 20, width: 100, height: 50 },
      },
    ];
    const startPositions = new Map([
      ['a', { left: 10, top: 20 }],
      ['b', { left: 200, top: 20 }],
    ]);
    const next = applySelectionLayoutDelta({
      mode: 'free',
      widgets,
      primaryId: 'a',
      primaryRect: { left: 30, top: 40, width: 100, height: 50 },
      startPositions,
      selectedIds: new Set(['a', 'b']),
    });
    expect(next.find((w) => w.id === 'a')?.free).toMatchObject({ left: 30, top: 40 });
    expect(next.find((w) => w.id === 'b')?.free).toMatchObject({ left: 220, top: 40 });
  });
});
