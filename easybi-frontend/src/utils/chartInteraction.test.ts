import { describe, expect, it, vi } from 'vitest';
import { handleChartSliceClick } from './chartInteraction';
import type { ChartItem } from '../types/dashboard';

function chartWithDrill(): ChartItem {
  return {
    id: 'c1',
    widgetId: 'w1',
    datasetId: 'ds-1',
    chartType: 'bar',
    title: 'Sales',
    config: {
      chartType: 'bar',
      dimensions: [{ field_name: 'region', alias: 'region' }],
      measures: [{ field_name: 'amount', alias: 'amount', aggregation: 'sum' }],
      drillDown: {
        enabled: true,
        levels: [
          { field_name: 'region', alias: 'region' },
          { field_name: 'city', alias: 'city' },
        ],
      },
    },
  };
}

describe('handleChartSliceClick', () => {
  it('passes functional updater to setDrillStack', () => {
    const setDrillStack = vi.fn(
      (
        _chartId: string,
        updater: (prev: { fieldName: string; value: string; label: string }[]) => unknown,
      ) => {
        if (typeof updater === 'function') {
          updater([]);
        }
      },
    );
    const clearLinkage = vi.fn();

    handleChartSliceClick(chartWithDrill(), 'region', '华东', {
      setDrillStack,
      setLinkageFilter: vi.fn(),
      clearLinkage,
    });

    expect(setDrillStack).toHaveBeenCalledWith('c1', expect.any(Function));
    expect(clearLinkage).toHaveBeenCalled();
  });
});
