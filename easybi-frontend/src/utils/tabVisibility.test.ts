import { describe, expect, it } from 'vitest';
import type { DashboardLayout } from '../types/dashboard';
import { defaultTabActiveKeys, hiddenWidgetIdsByTab } from './tabVisibility';

describe('tabVisibility', () => {
  const layout: DashboardLayout = {
    widgets: [
      {
        id: 'tab-d',
        type: 'tab',
        x: 0,
        y: 0,
        w: 12,
        h: 4,
        config: {
          tabs: [
            { key: 'a', label: 'A' },
            {
              key: 'b',
              label: 'B',
              widgets: [{ id: 'w1', type: 'chart', x: 0, y: 0, w: 4, h: 4 }],
            },
          ],
        },
      },
    ],
    mobile: {
      widgets: [
        {
          id: 'tab-m',
          type: 'tab',
          x: 0,
          y: 0,
          w: 12,
          h: 4,
          config: { tabs: [{ key: 'm1', label: 'M1' }] },
        },
      ],
    },
  };

  it('defaultTabActiveKeys includes desktop and mobile tabs', () => {
    expect(defaultTabActiveKeys(layout)).toEqual({ 'tab-d': 'a', 'tab-m': 'm1' });
  });

  it('hiddenWidgetIdsByTab hides charts in inactive tab panes', () => {
    const hidden = hiddenWidgetIdsByTab(layout, { 'tab-d': 'a' });
    expect(hidden.has('w1')).toBe(true);
  });

  it('hiddenWidgetIdsByTab hides filters in inactive tab panes', () => {
    const withFilter: DashboardLayout = {
      widgets: [
        {
          id: 'tab-d',
          type: 'tab',
          x: 0,
          y: 0,
          w: 12,
          h: 4,
          config: {
            tabs: [
              { key: 'a', label: 'A', widgets: [] },
              {
                key: 'b',
                label: 'B',
                widgets: [
                  {
                    id: 'f-hidden',
                    type: 'filter',
                    x: 0,
                    y: 0,
                    w: 4,
                    h: 2,
                    config: { fieldName: 'region', datasetId: 'ds1' },
                  },
                ],
              },
            ],
          },
        },
      ],
    };
    const hidden = hiddenWidgetIdsByTab(withFilter, { 'tab-d': 'a' });
    expect(hidden.has('f-hidden')).toBe(true);
  });

  it('hiddenWidgetIdsByTab recurses into nested tabs', () => {
    const nested: DashboardLayout = {
      widgets: [
        {
          id: 'outer-tab',
          type: 'tab',
          x: 0,
          y: 0,
          w: 12,
          h: 8,
          config: {
            tabs: [
              {
                key: 'active',
                label: 'Active',
                widgets: [
                  {
                    id: 'inner-tab',
                    type: 'tab',
                    x: 0,
                    y: 0,
                    w: 12,
                    h: 4,
                    config: {
                      tabs: [
                        { key: 'in-a', label: 'In A' },
                        {
                          key: 'in-b',
                          label: 'In B',
                          widgets: [
                            { id: 'w-nested', type: 'chart', x: 0, y: 0, w: 4, h: 4 },
                          ],
                        },
                      ],
                    },
                  },
                ],
              },
              { key: 'inactive', label: 'Inactive' },
            ],
          },
        },
      ],
    };
    const hidden = hiddenWidgetIdsByTab(nested, { 'inner-tab': 'in-a' });
    expect(hidden.has('w-nested')).toBe(true);
  });

  it('hiddenWidgetIdsByTab hides nested active pane when outer pane inactive', () => {
    const nested: DashboardLayout = {
      widgets: [
        {
          id: 'outer-tab',
          type: 'tab',
          x: 0,
          y: 0,
          w: 12,
          h: 8,
          config: {
            tabs: [
              {
                key: 'outer-active',
                label: 'Active',
                widgets: [
                  {
                    id: 'inner-tab',
                    type: 'tab',
                    x: 0,
                    y: 0,
                    w: 12,
                    h: 4,
                    config: {
                      tabs: [
                        {
                          key: 'in-active',
                          label: 'In Active',
                          widgets: [
                            { id: 'w-nested', type: 'chart', x: 0, y: 0, w: 4, h: 4 },
                          ],
                        },
                        { key: 'in-inactive', label: 'In Inactive' },
                      ],
                    },
                  },
                ],
              },
              { key: 'outer-inactive', label: 'Inactive' },
            ],
          },
        },
      ],
    };
    const hidden = hiddenWidgetIdsByTab(nested, { 'outer-tab': 'outer-inactive' });
    expect(hidden.has('w-nested')).toBe(true);
  });

  it('hiddenWidgetIdsByTab scopes to mobile canvas only', () => {
    const layout: DashboardLayout = {
      widgets: [
        {
          id: 'tab-d',
          type: 'tab',
          x: 0,
          y: 0,
          w: 12,
          h: 4,
          config: {
            tabs: [
              { key: 'a', label: 'A' },
              {
                key: 'b',
                label: 'B',
                widgets: [{ id: 'w-desktop-hidden', type: 'chart', x: 0, y: 0, w: 4, h: 4 }],
              },
            ],
          },
        },
      ],
      mobile: {
        widgets: [{ id: 'w-mobile', type: 'chart', x: 0, y: 0, w: 12, h: 4 }],
      },
    };
    const hidden = hiddenWidgetIdsByTab(layout, { 'tab-d': 'a' }, { layoutMode: 'mobile' });
    expect(hidden.has('w-desktop-hidden')).toBe(false);
    expect(hidden.has('w-mobile')).toBe(false);
  });
});
