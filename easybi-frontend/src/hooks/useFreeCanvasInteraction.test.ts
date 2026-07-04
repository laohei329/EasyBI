import { describe, expect, it } from 'vitest';
import { applyFreeResizeRaw } from './useFreeCanvasInteraction';

describe('applyFreeResizeRaw', () => {
  const baseState = {
    kind: 'resize' as const,
    widgetId: 'w1',
    dir: 'se' as const,
    startX: 0,
    startY: 0,
    startLeft: 10,
    startTop: 20,
    startWidth: 100,
    startHeight: 50,
    fine: false,
    startPositions: new Map(),
  };

  it('grows from southeast handle', () => {
    const rect = applyFreeResizeRaw(baseState, 20, 10, 40, 30);
    expect(rect).toMatchObject({ left: 10, top: 20, width: 120, height: 60 });
  });

  it('respects minimum size on west edge', () => {
    const rect = applyFreeResizeRaw(
      { ...baseState, dir: 'w' },
      200,
      0,
      80,
      30,
    );
    expect(rect.width).toBe(80);
    expect(rect.left).toBe(30);
  });
});
