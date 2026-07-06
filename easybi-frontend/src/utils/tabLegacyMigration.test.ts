import { describe, expect, it } from 'vitest';
import type { DashboardLayout } from '../types/dashboard';
import { migrateTabWidgetIdsToNested } from './tabLayoutUtils';
import { migrateLayoutConfig } from './configMigrationCore';

describe('migrateTabWidgetIdsToNested', () => {
  it('moves root widgets referenced by widgetIds into tab.widgets', () => {
    const layout: DashboardLayout = {
      widgets: [
        { id: 'chart-1', type: 'chart', refId: 'c1', x: 0, y: 0, w: 6, h: 4 },
        {
          id: 'tab1',
          type: 'tab',
          x: 0,
          y: 4,
          w: 12,
          h: 6,
          config: {
            tabs: [
              { key: 'a', label: 'A', widgetIds: ['chart-1'], widgets: [] },
              { key: 'b', label: 'B', widgets: [] },
            ],
          },
        },
      ],
    };
    const next = migrateTabWidgetIdsToNested(layout);
    expect(next.widgets.some((w) => w.id === 'chart-1')).toBe(false);
    const tabCfg = next.widgets[0].config as {
      tabs: { key: string; widgets: { id: string }[]; widgetIds?: unknown }[];
    };
    expect(tabCfg.tabs[0].widgets[0]?.id).toBe('chart-1');
    expect(tabCfg.tabs[0].widgetIds).toBeUndefined();
  });

  it('migrateLayoutConfig applies tab widgetIds migration on load', () => {
    const layout: DashboardLayout = {
      widgets: [
        { id: 'w-f', type: 'filter', x: 0, y: 0, w: 4, h: 2, config: { fieldName: 'x', datasetId: 'ds' } },
        {
          id: 'tab1',
          type: 'tab',
          x: 0,
          y: 2,
          w: 12,
          h: 4,
          config: { tabs: [{ key: 't1', label: 'T1', widgetIds: ['w-f'], widgets: [] }] },
        },
      ],
    };
    const next = migrateLayoutConfig(layout);
    expect(next.widgets).toHaveLength(1);
    const pane = (next.widgets[0].config as { tabs: { widgets: { id: string }[] }[] }).tabs[0];
    expect(pane.widgets[0]?.id).toBe('w-f');
  });
});
