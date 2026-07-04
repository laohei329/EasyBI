import { describe, expect, it } from 'vitest';
import type { DashboardLayout } from '../types/dashboard';
import { migrateTabWidgetIdsToNested } from './tabMigration';
import { hiddenWidgetIdsByTab } from './tabVisibility';

describe('tabMigration', () => {
  it('moves widgetIds into tab.widgets and removes from root', () => {
    const layout: DashboardLayout = {
      positionMode: 'grid',
      grid: { cols: 12, rowHeight: 30, margin: [8, 8] },
      widgets: [
        { id: 'chart-1', type: 'chart', x: 0, y: 0, w: 4, h: 4, refId: 'c1' },
        {
          id: 'tab-1',
          type: 'tab',
          x: 0,
          y: 4,
          w: 12,
          h: 4,
          config: {
            tabs: [
              { key: 'a', label: 'A', widgetIds: ['chart-1'], widgets: [] },
              { key: 'b', label: 'B', widgetIds: [], widgets: [] },
            ],
          },
        },
      ],
    };
    const next = migrateTabWidgetIdsToNested(layout);
    expect(next.widgets.some((w) => w.id === 'chart-1')).toBe(false);
    const tab = next.widgets.find((w) => w.id === 'tab-1');
    const paneA = (tab?.config as { tabs: { key: string; widgets: { id: string }[] }[] }).tabs.find(
      (t) => t.key === 'a',
    );
    expect(paneA?.widgets?.[0]?.id).toBe('chart-1');
  });

  it('hides nested tab chart ids from inactive tab for query', () => {
    const layout: DashboardLayout = {
      positionMode: 'grid',
      grid: { cols: 12, rowHeight: 30, margin: [8, 8] },
      widgets: [
        {
          id: 'tab-1',
          type: 'tab',
          x: 0,
          y: 0,
          w: 12,
          h: 4,
          config: {
            tabs: [
              {
                key: 'a',
                label: 'A',
                widgets: [{ id: 'w-a', type: 'chart', x: 0, y: 0, w: 4, h: 4, refId: 'c1' }],
              },
              {
                key: 'b',
                label: 'B',
                widgets: [{ id: 'w-b', type: 'chart', x: 0, y: 0, w: 4, h: 4, refId: 'c2' }],
              },
            ],
          },
        },
      ],
    };
    const hidden = hiddenWidgetIdsByTab(layout, { 'tab-1': 'a' });
    expect(hidden.has('w-b')).toBe(true);
    expect(hidden.has('w-a')).toBe(false);
  });
});
