import { describe, expect, it } from 'vitest';
import { migrateChartItem, migrateFilterConfig } from './configMigrationCore';
import type { ChartItem } from '../types/dashboard';

describe('configMigration', () => {
  it('syncs chart config chartType with item chartType', () => {
    const chart: ChartItem = {
      id: '1',
      widgetId: 'w1',
      datasetId: 'ds',
      chartType: 'line',
      config: {
        chartType: 'bar',
        dimensions: [{ field_name: 'region' }],
        measures: [{ field_name: 'amount', aggregation: 'sum' }],
      },
    };
    const next = migrateChartItem(chart);
    expect(next.chartType).toBe('line');
    expect(next.config.chartType).toBe('line');
  });

  it('strips foreign barStyle when chartType is line', () => {
    const chart: ChartItem = {
      id: '1',
      widgetId: 'w1',
      datasetId: 'ds',
      chartType: 'line',
      config: {
        chartType: 'line',
        dimensions: [{ field_name: 'region' }],
        measures: [{ field_name: 'amount', aggregation: 'sum' }],
        barStyle: { orientation: 'horizontal' },
      },
    };
    const next = migrateChartItem(chart);
    expect(next.config.barStyle).toBeUndefined();
  });

  it('defaults range filter variant to input', () => {
    const next = migrateFilterConfig({
      fieldName: 'amount',
      filterType: 'range',
    });
    expect(next.filterType).toBe('range');
    expect(next.rangeVariant).toBe('input');
  });
});
