import { describe, expect, it } from 'vitest';
import type { DashboardLayout } from '../types/dashboard';
import { findWidgetScope, getFreeStackSiblings, mapScopedWidgets } from './widgetLayoutScope';

const layout: DashboardLayout = {
  positionMode: 'free',
  grid: { cols: 12, rowHeight: 30, margin: [8, 8] },
  widgets: [
    {
      id: 'tab-1',
      type: 'tab',
      x: 0,
      y: 0,
      w: 12,
      h: 6,
      config: {
        tabs: [
          {
            key: 'a',
            label: 'A',
            widgets: [
              {
                id: 'inner-1',
                type: 'text',
                x: 0,
                y: 0,
                w: 2,
                h: 1,
                free: { left: 10, top: 20, width: 80, height: 40 },
              },
            ],
          },
        ],
      },
    },
    { id: 'root-1', type: 'text', x: 0, y: 0, w: 2, h: 1 },
  ],
};

describe('widgetLayoutScope', () => {
  it('finds tab inner widget scope', () => {
    expect(findWidgetScope(layout, 'inner-1')).toEqual({
      kind: 'tab',
      tabWidgetId: 'tab-1',
      tabKey: 'a',
    });
  });

  it('uses tab pane widgets for free stack siblings', () => {
    const siblings = getFreeStackSiblings(layout, 'desktop', {
      tabWidgetId: 'tab-1',
      tabKey: 'a',
    });
    expect(siblings).toHaveLength(1);
    expect(siblings[0]?.id).toBe('inner-1');
  });

  it('maps scoped tab widgets', () => {
    const next = mapScopedWidgets(
      layout,
      { kind: 'tab', tabWidgetId: 'tab-1', tabKey: 'a' },
      (widgets) => widgets.map((w) => ({ ...w, x: w.x + 1 })),
    );
    const inner = next.widgets[0]?.config?.tabs?.[0]?.widgets?.[0];
    expect(inner?.x).toBe(1);
  });

  it('finds widgets inside mobile tab panes', () => {
    const mobileLayout: DashboardLayout = {
      widgets: [],
      mobile: {
        widgets: [
          {
            id: 'm-tab',
            type: 'tab',
            x: 0,
            y: 0,
            w: 12,
            h: 6,
            config: {
              tabs: [
                {
                  key: 'm1',
                  label: 'M1',
                  widgets: [{ id: 'm-inner', type: 'text', x: 0, y: 0, w: 2, h: 1 }],
                },
              ],
            },
          },
        ],
      },
    };
    expect(findWidgetScope(mobileLayout, 'm-inner', 'mobile')).toEqual({
      kind: 'tab',
      tabWidgetId: 'm-tab',
      tabKey: 'm1',
    });
  });

  it('does not fall back to desktop when layoutMode is mobile', () => {
    const layout: DashboardLayout = {
      widgets: [{ id: 'd-only', type: 'text', x: 0, y: 0, w: 2, h: 1, config: { content: 'x' } }],
      mobile: { widgets: [] },
    };
    expect(findWidgetScope(layout, 'd-only', 'mobile')).toBeNull();
  });
});
