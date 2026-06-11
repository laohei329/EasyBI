import { describe, expect, it } from 'vitest';
import {
  buildDrillPathFieldOptions,
  resolveChartDimensionDisplayName,
  stripLegacyOptionLabel,
} from './chartFieldDisplay';
import type { ChartConfig } from '../types/chart';

const tableConfig: ChartConfig = {
  chartType: 'table',
  dimensions: [
    { field_name: 'region', display_name: '地区' },
    { field_name: 'product', display_name: '产品' },
  ],
  measures: [{ field_name: 'amount', aggregation: 'sum' }],
};

const datasetFields = [
  { fieldName: 'region', displayName: '销售地区', dataType: 'varchar', fieldRole: 'dimension' },
  { fieldName: 'product', displayName: '产品名称', dataType: 'varchar', fieldRole: 'dimension' },
  { fieldName: 'amount', displayName: '金额', dataType: 'decimal', fieldRole: 'measure' },
];

describe('chartFieldDisplay', () => {
  it('resolveChartDimensionDisplayName prefers chart slot alias', () => {
    expect(resolveChartDimensionDisplayName(tableConfig, 'region', datasetFields)).toBe('地区');
  });

  it('resolveChartDimensionDisplayName falls back to dataset metadata', () => {
    const cfg: ChartConfig = {
      chartType: 'table',
      dimensions: [{ field_name: 'region' }],
      measures: [],
    };
    expect(resolveChartDimensionDisplayName(cfg, 'product', datasetFields)).toBe('产品名称');
  });

  it('buildDrillPathFieldOptions uses dataset dimensions only', () => {
    const opts = buildDrillPathFieldOptions(tableConfig, datasetFields);
    expect(opts.map((o) => o.value)).toEqual(['region', 'product']);
    expect(opts[0].label).toBe('地区 (region)');
  });

  it('stripLegacyOptionLabel removes polluted drill label', () => {
    expect(stripLegacyOptionLabel('region', '地区 (region)')).toBe('地区');
  });
});
