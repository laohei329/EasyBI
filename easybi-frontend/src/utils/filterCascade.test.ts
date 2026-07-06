import { describe, expect, it } from 'vitest';
import type { DashboardLayout, FilterConfig } from '../types/dashboard';
import {
  clearCascadeDescendantFilters,
  listCascadeChildWidgetIds,
  resetAllGlobalFilters,
  resolveFilterCascadeQuery,
} from './filterCascade';

describe('filterCascade', () => {
  const childConfig: FilterConfig = {
    fieldName: 'city',
    datasetId: 'ds',
    filterType: 'select',
    cascadeFrom: { widgetId: 'f-parent' },
  };

  const layout: DashboardLayout = {
    widgets: [
      {
        id: 'tab1',
        type: 'tab',
        x: 0,
        y: 0,
        w: 12,
        h: 6,
        config: {
          tabs: [
            {
              key: 't1',
              label: '页1',
              widgets: [
                {
                  id: 'f-parent',
                  type: 'filter',
                  x: 0,
                  y: 0,
                  w: 4,
                  h: 2,
                  config: { fieldName: 'region', datasetId: 'ds', filterType: 'select' },
                },
                {
                  id: 'f-child',
                  type: 'filter',
                  x: 0,
                  y: 2,
                  w: 4,
                  h: 2,
                  config: childConfig,
                },
              ],
            },
          ],
        },
      },
    ],
  };

  it('finds cascade parent in tab-nested filter', () => {
    const q = resolveFilterCascadeQuery(childConfig, layout, [
      { widgetId: 'f-parent', fieldName: 'region', value: '华东' },
    ]);
    expect(q).toEqual({ cascadeField: 'region', cascadeValue: '华东' });
  });

  it('lists cascade children across nested layout', () => {
    expect(listCascadeChildWidgetIds(layout, 'f-parent')).toEqual(['f-child']);
  });

  it('clears descendant filter values', () => {
    const next = clearCascadeDescendantFilters(
      layout,
      'f-parent',
      [
        { widgetId: 'f-parent', fieldName: 'region', value: '华东' },
        { widgetId: 'f-child', fieldName: 'city', value: '上海' },
      ],
    );
    expect(next.find((f) => f.widgetId === 'f-child')?.value).toBe('');
  });

  it('resetAllGlobalFilters blanks all filters and clears cascade descendants', () => {
    const next = resetAllGlobalFilters(layout, [
      { widgetId: 'f-parent', fieldName: 'region', value: '华东' },
      { widgetId: 'f-child', fieldName: 'city', value: '上海' },
    ]);
    expect(next.find((f) => f.widgetId === 'f-parent')?.value).toBe('');
    expect(next.find((f) => f.widgetId === 'f-child')?.value).toBe('');
  });

  it('ignores cascade parent outside active tab scope', () => {
    const crossTabLayout: DashboardLayout = {
      widgets: [
        {
          id: 'tab-root',
          type: 'tab',
          x: 0,
          y: 0,
          w: 12,
          h: 8,
          config: {
            tabs: [
              {
                key: 't1',
                label: '页1',
                widgets: [
                  {
                    id: 'f-parent',
                    type: 'filter',
                    x: 0,
                    y: 0,
                    w: 4,
                    h: 2,
                    config: { fieldName: 'region', datasetId: 'ds', filterType: 'select' },
                  },
                ],
              },
              {
                key: 't2',
                label: '页2',
                widgets: [
                  {
                    id: 'f-child',
                    type: 'filter',
                    x: 0,
                    y: 0,
                    w: 4,
                    h: 2,
                    config: childConfig,
                  },
                ],
              },
            ],
          },
        },
      ],
    };
    const filters = [{ widgetId: 'f-parent', fieldName: 'region', value: '华东' }];
    const onChildTab = resolveFilterCascadeQuery(childConfig, crossTabLayout, filters, {
      tabActiveKeys: { 'tab-root': 't2' },
    });
    expect(onChildTab).toBeNull();
    const onParentTab = resolveFilterCascadeQuery(childConfig, crossTabLayout, filters, {
      tabActiveKeys: { 'tab-root': 't1' },
    });
    expect(onParentTab).toEqual({ cascadeField: 'region', cascadeValue: '华东' });
  });

  it('resolves cascade when parent is outside tab but child is in nested tab layout', () => {
    const rootLayout: DashboardLayout = {
      widgets: [
        {
          id: 'f-parent',
          type: 'filter',
          x: 0,
          y: 0,
          w: 4,
          h: 2,
          config: { fieldName: 'region', datasetId: 'ds', filterType: 'select' },
        },
        {
          id: 'tab-root',
          type: 'tab',
          x: 0,
          y: 2,
          w: 12,
          h: 6,
          config: {
            tabs: [
              {
                key: 't1',
                label: '页1',
                widgets: [
                  {
                    id: 'f-child',
                    type: 'filter',
                    x: 0,
                    y: 0,
                    w: 4,
                    h: 2,
                    config: childConfig,
                  },
                ],
              },
            ],
          },
        },
      ],
    };
    const nestedTabLayout: DashboardLayout = {
      widgets: rootLayout.widgets[1].config!.tabs![0].widgets!,
    };
    const filters = [{ widgetId: 'f-parent', fieldName: 'region', value: '华东' }];
    const scope = { tabActiveKeys: { 'tab-root': 't1' } };

    expect(resolveFilterCascadeQuery(childConfig, nestedTabLayout, filters, scope)).toBeNull();
    expect(resolveFilterCascadeQuery(childConfig, rootLayout, filters, scope)).toEqual({
      cascadeField: 'region',
      cascadeValue: '华东',
    });
  });
});
