import { describe, expect, it } from 'vitest';
import type { DashboardLayout } from '../types/dashboard';
import { useDashboardCanvasModel } from './useDashboardCanvasModel';
import { renderHook } from '@testing-library/react';

const layout: DashboardLayout = {
  widgets: [
    { id: 'w1', type: 'text', x: 0, y: 0, w: 4, h: 2, config: { content: 'a' } },
    { id: 'w2', type: 'text', x: 4, y: 0, w: 4, h: 2, config: { content: 'b' } },
  ],
  grid: { cols: 12, rowHeight: 40 },
};

describe('useDashboardCanvasModel', () => {
  it('filters hidden tab widgets and builds selection set', () => {
    const tabLayout: DashboardLayout = {
      ...layout,
      widgets: [
        {
          id: 'tab1',
          type: 'tab',
          x: 0,
          y: 0,
          w: 12,
          h: 8,
          config: {
            tabs: [
              { key: 't1', label: 'T1', widgets: [{ id: 'inner', type: 'text', x: 0, y: 0, w: 4, h: 2 }] },
              { key: 't2', label: 'T2', widgets: [] },
            ],
          },
        },
      ],
    };
    const { result } = renderHook(() =>
      useDashboardCanvasModel(tabLayout, {
        tabActiveKeys: { tab1: 't2' },
        selectedWidgetId: 'tab1',
      }),
    );
    expect(result.current.visibleWidgets.map((w) => w.id)).toEqual(['tab1']);
    expect(result.current.selectionSet.has('tab1')).toBe(true);
  });
});
