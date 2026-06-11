import { describe, expect, it } from 'vitest';
import type { ChartConfig } from './chart';
import {
  CHART_TYPE_FAMILY,
  asCartesianConfig,
  asInteractionConfig,
  asPivotConfig,
  chartConfigFor,
  getChartFamily,
  isChartType,
  listChartDimensionFields,
  primaryDrillDimensionField,
  toDimensionFieldOptions,
  stripEmptyFieldBindings,
  pruneForeignChartFields,
  normalizePersistedChartConfig,
} from './chartConfigFamilies';

describe('chartConfigFamilies', () => {
  it('maps every chartType to a family', () => {
    const types = Object.keys(CHART_TYPE_FAMILY) as (keyof typeof CHART_TYPE_FAMILY)[];
    expect(types).toHaveLength(16);
    expect(new Set(Object.values(CHART_TYPE_FAMILY)).size).toBe(6);
  });

  it('narrows bar config for barStyle', () => {
    const wide: ChartConfig = {
      chartType: 'bar',
      dimensions: [{ field_name: 'region' }],
      measures: [{ field_name: 'amount', aggregation: 'sum' }],
      barStyle: { orientation: 'horizontal' },
    };
    expect(isChartType(wide, 'bar')).toBe(true);
    if (isChartType(wide, 'bar')) {
      expect(wide.barStyle?.orientation).toBe('horizontal');
    }
    const narrow = chartConfigFor(wide, 'bar');
    expect(narrow.barStyle?.orientation).toBe('horizontal');
    expect(asCartesianConfig(wide)?.chartType).toBe('bar');
    expect(asPivotConfig(wide)).toBeNull();
  });

  it('narrows pivot rows/columns', () => {
    const wide: ChartConfig = {
      chartType: 'pivot',
      dimensions: [],
      rows: [{ field_name: 'r' }],
      columns: [{ field_name: 'c' }],
      measures: [{ field_name: 'v', aggregation: 'sum' }],
      pivotTotals: { rowGrandTotal: true },
    };
    const pivot = asPivotConfig(wide);
    expect(pivot?.rows[0].field_name).toBe('r');
    expect(getChartFamily('pivot')).toBe('pivot');
  });

  it('listChartDimensionFields respects family slots', () => {
    const bar: ChartConfig = {
      chartType: 'bar',
      dimensions: [{ field_name: 'x' }],
      series: [{ field_name: 's' }],
      measures: [{ field_name: 'm' }],
    };
    expect(listChartDimensionFields(bar).map((d) => d.field_name)).toEqual(['x', 's']);
    const pivot: ChartConfig = {
      chartType: 'pivot',
      dimensions: [],
      rows: [{ field_name: 'r' }],
      columns: [{ field_name: 'c' }],
      measures: [{ field_name: 'v' }],
    };
    expect(listChartDimensionFields(pivot).map((d) => d.field_name)).toEqual(['r', 'c']);
    expect(primaryDrillDimensionField(pivot)?.field_name).toBe('r');
  });

  it('toDimensionFieldOptions builds labels', () => {
    const opts = toDimensionFieldOptions([
      { field_name: 'region', display_name: '地区' },
    ]);
    expect(opts[0]).toEqual({ value: 'region', label: '地区 (region)' });
  });

  it('stripEmptyFieldBindings removes orphan pivot slots on bar', () => {
    const bar: ChartConfig = {
      chartType: 'bar',
      dimensions: [{ field_name: 'x' }],
      measures: [{ field_name: 'm' }],
      rows: [{ field_name: 'orphan' }],
    };
    expect(stripEmptyFieldBindings(bar).rows).toBeUndefined();
  });

  it('pruneForeignChartFields removes barStyle from line config', () => {
    const line: ChartConfig = {
      chartType: 'line',
      dimensions: [{ field_name: 'x' }],
      measures: [{ field_name: 'm' }],
      barStyle: { orientation: 'horizontal' },
      markLines: [{ value: 100 }],
    };
    const pruned = pruneForeignChartFields(line);
    expect(pruned.barStyle).toBeUndefined();
    expect(pruned.markLines).toHaveLength(1);
  });

  it('normalizePersistedChartConfig prunes foreign fields and empty slots', () => {
    const kpi: ChartConfig = {
      chartType: 'kpi',
      dimensions: [{ field_name: '' }],
      measures: [{ field_name: 'sales', aggregation: 'sum' }],
      barStyle: { orientation: 'vertical' },
      comboSeries: [{ field_name: 'x', chartType: 'line' }],
      series: [{ field_name: 'orphan' }],
    };
    const normalized = normalizePersistedChartConfig(kpi);
    expect(normalized.barStyle).toBeUndefined();
    expect(normalized.comboSeries).toBeUndefined();
    expect(normalized.series).toBeUndefined();
    expect(normalized.dimensions).toHaveLength(0);
  });

  it('normalizePersistedChartConfig migrates group_table to table', () => {
    const legacy = {
      chartType: 'group_table',
      dimensions: [{ field_name: 'region' }],
      measures: [{ field_name: 'amount', aggregation: 'sum' }],
    } as ChartConfig;
    const normalized = normalizePersistedChartConfig(legacy);
    expect(normalized.chartType).toBe('table');
    expect(normalized.measures).toHaveLength(1);
  });

  it('normalizePersistedChartConfig moves table legacy measures into display columns', () => {
    const table: ChartConfig = {
      chartType: 'table',
      dimensions: [{ field_name: 'order_date' }, { field_name: 'region' }],
      measures: [],
    };
    const normalized = normalizePersistedChartConfig(table);
    expect(normalized.measures).toHaveLength(0);
    expect(normalized.dimensions?.map((d) => d.field_name)).toEqual(['order_date', 'region']);
  });

  it('normalizePersistedChartConfig preserves grouped table measures with aggregation', () => {
    const grouped: ChartConfig = {
      chartType: 'table',
      dimensions: [{ field_name: 'region' }, { field_name: 'product' }],
      measures: [
        { field_name: 'amount', aggregation: 'sum', alias: '销售额' },
        { field_name: 'quantity', aggregation: 'sum', alias: '数量' },
      ],
    };
    const normalized = normalizePersistedChartConfig(grouped);
    expect(normalized.measures).toHaveLength(2);
    expect(normalized.measures?.[0].aggregation).toBe('sum');
    expect(normalized.dimensions?.map((d) => d.field_name)).toEqual(['region', 'product']);
  });

  it('normalizePersistedChartConfig fills default aggregation for grouped table measures', () => {
    const grouped: ChartConfig = {
      chartType: 'table',
      dimensions: [{ field_name: 'region' }, { field_name: 'product' }],
      measures: [
        { field_name: 'amount', alias: '销售额' },
        { field_name: 'quantity', alias: '数量' },
      ],
    };
    const normalized = normalizePersistedChartConfig(grouped);
    expect(normalized.measures).toHaveLength(2);
    expect(normalized.measures?.[0].aggregation).toBe('sum');
    expect(normalized.measures?.[1].aggregation).toBe('sum');
  });

  it('normalizePersistedChartConfig repairs merged table measures back into measures slot', () => {
    const corrupted: ChartConfig = {
      chartType: 'table',
      dimensions: [
        { field_name: 'region' },
        { field_name: 'product' },
        { field_name: 'amount', display_name: '销售额' },
        { field_name: 'quantity', display_name: '数量' },
      ],
      measures: [],
    };
    const normalized = normalizePersistedChartConfig(corrupted);
    expect(normalized.dimensions?.map((d) => d.field_name)).toEqual(['region', 'product']);
    expect(normalized.measures).toHaveLength(2);
    expect(normalized.measures?.[0]).toMatchObject({
      field_name: 'amount',
      aggregation: 'sum',
      alias: '销售额',
    });
  });

  it('normalizePersistedChartConfig does not repair detail table display columns', () => {
    const detail: ChartConfig = {
      chartType: 'table',
      dimensions: [
        { field_name: 'order_date' },
        { field_name: 'region' },
        { field_name: 'product' },
        { field_name: 'amount', display_name: '销售额' },
        { field_name: 'quantity', display_name: '数量' },
      ],
      measures: [],
    };
    const normalized = normalizePersistedChartConfig(detail);
    expect(normalized.dimensions).toHaveLength(5);
    expect(normalized.measures).toHaveLength(0);
  });

  it('asInteractionConfig narrows interactive charts', () => {
    const bar: ChartConfig = {
      chartType: 'bar',
      dimensions: [{ field_name: 'x' }],
      measures: [{ field_name: 'm' }],
      jump: { enabled: true, type: 'url', url: '/a' },
    };
    expect(asInteractionConfig(bar)?.jump?.url).toBe('/a');
    expect(asInteractionConfig({ chartType: 'gauge', dimensions: [], measures: [{ field_name: 'm' }] })).toBeNull();
  });

});
