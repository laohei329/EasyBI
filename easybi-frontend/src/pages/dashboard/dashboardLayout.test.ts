import { describe, expect, it } from 'vitest';
import type { ChartItem, DashboardLayout, TabConfig } from '../../types/dashboard';
import { syncLayoutWidgets } from './dashboardLayout';

function chart(id: string, widgetId: string): ChartItem {
  return {
    id,
    widgetId,
    title: id,
    chartType: 'bar',
    datasetId: 'ds1',
    config: {},
  } as ChartItem;
}

describe('syncLayoutWidgets', () => {
  it('保留 mobile 布局', () => {
    const layout: DashboardLayout = {
      grid: { cols: 12, rowHeight: 30, compactType: 'vertical', margin: [8, 8] },
      background: '#fff',
      widgets: [],
      mobile: {
        widgets: [
          { id: 'm1', type: 'text', x: 0, y: 0, w: 12, h: 2, config: { content: 'mobile' } },
        ],
      },
    };
    const synced = syncLayoutWidgets(layout, [chart('c1', 'w-c1')]);
    expect(synced.mobile?.widgets).toHaveLength(1);
    expect(synced.mobile?.widgets?.[0]?.id).toBe('m1');
    expect(synced.widgets.some((w) => w.type === 'chart' && w.refId === 'c1')).toBe(true);
  });

  it('Tab 内独有图表不重复插入根 widgets', () => {
    const layout: DashboardLayout = {
      grid: { cols: 12, rowHeight: 30, compactType: 'vertical', margin: [8, 8] },
      background: '#fff',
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
              {
                key: 't1',
                label: '页签',
                widgets: [
                  { id: 'w-nested', type: 'chart', refId: 'c-nested', x: 0, y: 0, w: 6, h: 4 },
                ],
              },
            ],
          },
        },
      ],
    };
    const synced = syncLayoutWidgets(layout, [chart('c-nested', 'w-nested')]);
    const rootCharts = synced.widgets.filter((w) => w.type === 'chart');
    expect(rootCharts).toHaveLength(0);
    const tabCfg = synced.widgets[0].config as {
      tabs: { widgets: { refId?: string }[] }[];
    };
    expect(tabCfg.tabs[0].widgets[0].refId).toBe('c-nested');
  });

  it('根画布与 Tab 内各有一份图表时分别保留', () => {
    const layout: DashboardLayout = {
      grid: { cols: 12, rowHeight: 30, compactType: 'vertical', margin: [8, 8] },
      background: '#fff',
      widgets: [
        { id: 'w-root', type: 'chart', refId: 'c-root', x: 0, y: 0, w: 6, h: 4 },
        {
          id: 'tab1',
          type: 'tab',
          x: 0,
          y: 4,
          w: 12,
          h: 8,
          config: {
            tabs: [
              {
                key: 't1',
                label: '页签',
                widgets: [
                  { id: 'w-tab', type: 'chart', refId: 'c-tab', x: 0, y: 0, w: 6, h: 4 },
                ],
              },
            ],
          },
        },
      ],
    };
    const synced = syncLayoutWidgets(layout, [
      chart('c-root', 'w-root'),
      chart('c-tab', 'w-tab'),
    ]);
    const rootCharts = synced.widgets.filter((w) => w.type === 'chart');
    expect(rootCharts).toHaveLength(1);
    expect(rootCharts[0].refId).toBe('c-root');
  });

  it('syncs chart inside doubly nested tab', () => {
    const layout: DashboardLayout = {
      grid: { cols: 12, rowHeight: 30, compactType: 'vertical', margin: [8, 8] },
      background: '#fff',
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
                            { id: 'w-old', type: 'chart', refId: 'c-deep', x: 0, y: 0, w: 6, h: 4 },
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
    const synced = syncLayoutWidgets(layout, [chart('c-deep', 'w-new')]);
    const tabCfg = synced.widgets[0].config as TabConfig;
    const innerTab = tabCfg.tabs?.[0]?.widgets?.[0];
    const innerCfg = innerTab?.config as TabConfig | undefined;
    const deep = innerCfg?.tabs?.[0]?.widgets?.[0];
    expect(deep?.id).toBe('w-new');
    expect(deep?.refId).toBe('c-deep');
  });
});
