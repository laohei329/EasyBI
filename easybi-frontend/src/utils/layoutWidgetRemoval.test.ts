import { describe, expect, it } from 'vitest';
import type { DashboardLayout } from '../types/dashboard';
import {
  collectWidgetDescendants,
  purgeLayoutReferences,
  pruneOrphanCharts,
  removeWidgetFromLayout,
  findLayoutWidget,
} from './dashboardLayoutUtils';
import type { ChartItem } from '../types/dashboard';
import { syncLayoutWidgets } from '../pages/dashboard/dashboardLayout';

describe('removeWidgetFromLayout', () => {
  it('removes tab-nested chart widget', () => {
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
                  { id: 'w-nested', type: 'chart', refId: 'c1', x: 0, y: 0, w: 6, h: 4 },
                ],
              },
            ],
          },
        },
      ],
    };
    const next = removeWidgetFromLayout(layout, 'w-nested');
    expect(findLayoutWidget(next, 'w-nested')).toBeUndefined();
  });

  it('removes mobile widget', () => {
    const layout: DashboardLayout = {
      widgets: [],
      mobile: {
        widgets: [{ id: 'm1', type: 'text', x: 0, y: 0, w: 4, h: 2, config: { content: 'hi' } }],
      },
    };
    const next = removeWidgetFromLayout(layout, 'm1');
    expect(next.mobile?.widgets).toHaveLength(0);
  });

  it('removes widget inside doubly nested tab', () => {
    const layout: DashboardLayout = {
      widgets: [
        {
          id: 'tab-outer',
          type: 'tab',
          x: 0,
          y: 0,
          w: 12,
          h: 8,
          config: {
            tabs: [
              {
                key: 'p1',
                label: 'P1',
                widgets: [
                  {
                    id: 'tab-inner',
                    type: 'tab',
                    x: 0,
                    y: 0,
                    w: 12,
                    h: 4,
                    config: {
                      tabs: [
                        {
                          key: 'c1',
                          label: 'C1',
                          widgets: [
                            { id: 'w-deep', type: 'chart', refId: 'c1', x: 0, y: 0, w: 6, h: 4 },
                          ],
                        },
                      ],
                    },
                  },
                ],
              },
            ],
          },
        },
      ],
    };
    const next = removeWidgetFromLayout(layout, 'w-deep');
    expect(findLayoutWidget(next, 'w-deep')).toBeUndefined();
  });
});

describe('purgeLayoutReferences', () => {
  it('drops linkage rules and filter targets pointing at removed chart', () => {
    const layout: DashboardLayout = {
      widgets: [
        {
          id: 'w1',
          type: 'chart',
          refId: 'c1',
          x: 0,
          y: 0,
          w: 6,
          h: 4,
          linkageOutput: [
            {
              sourceWidgetId: 'w1',
              sourceFieldId: 'region',
              targetWidgetId: 'w2',
              targetFieldId: 'region',
            },
          ],
        },
        { id: 'w2', type: 'chart', refId: 'c2', x: 6, y: 0, w: 6, h: 4 },
        {
          id: 'f1',
          type: 'filter',
          x: 0,
          y: 4,
          w: 4,
          h: 2,
          config: {
            fieldName: 'region',
            datasetId: 'ds',
            targetChartIds: ['c2'],
          },
        },
      ],
    };
    const next = purgeLayoutReferences(layout, 'w2', 'c2');
    expect(next.widgets[0].linkageOutput).toBeUndefined();
    expect((next.widgets[2].config as { targetChartIds?: string[] }).targetChartIds).toBeUndefined();
  });
});

describe('collectWidgetDescendants', () => {
  it('collects nested tab chart widgets', () => {
    const tab = {
      id: 'tab1',
      type: 'tab' as const,
      x: 0,
      y: 0,
      w: 12,
      h: 6,
      config: {
        tabs: [
          {
            key: 't1',
            label: 'T1',
            widgets: [
              { id: 'w-nested', type: 'chart' as const, refId: 'c1', x: 0, y: 0, w: 6, h: 4 },
            ],
          },
        ],
      },
    };
    const ids = collectWidgetDescendants(tab).map((w) => w.id);
    expect(ids).toEqual(['tab1', 'w-nested']);
  });
});

describe('pruneOrphanCharts', () => {
  it('drops charts without layout widget ref', () => {
    const layout: DashboardLayout = {
      widgets: [{ id: 'w1', type: 'chart', refId: 'c1', x: 0, y: 0, w: 6, h: 4 }],
    };
    const charts: ChartItem[] = [
      {
        id: 'c1',
        widgetId: 'w1',
        chartType: 'bar',
        datasetId: 'ds',
        title: 'A',
        config: { chartType: 'bar', dimensions: [], measures: [] },
      },
      {
        id: 'c-orphan',
        widgetId: 'w-orphan',
        chartType: 'line',
        datasetId: 'ds',
        title: 'Orphan',
        config: { chartType: 'line', dimensions: [], measures: [] },
      },
    ];
    const pruned = pruneOrphanCharts(layout, charts);
    expect(pruned.map((c) => c.id)).toEqual(['c1']);
  });
});

describe('syncLayoutWidgets after tab removal', () => {
  it('does not revive charts removed with tab container', () => {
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
                label: 'T1',
                widgets: [
                  { id: 'w-nested', type: 'chart', refId: 'c1', x: 0, y: 0, w: 6, h: 4 },
                ],
              },
            ],
          },
        },
      ],
    };
    const charts: ChartItem[] = [
      {
        id: 'c1',
        widgetId: 'w-nested',
        chartType: 'bar',
        datasetId: 'ds',
        title: 'Nested',
        config: { chartType: 'bar', dimensions: [], measures: [] },
      },
    ];
    const withoutTab = removeWidgetFromLayout(layout, 'tab1');
    const pruned = pruneOrphanCharts(withoutTab, charts);
    const synced = syncLayoutWidgets(withoutTab, pruned);
    expect(pruned).toHaveLength(0);
    expect(synced.widgets.filter((w) => w.type === 'chart')).toHaveLength(0);
  });
});
