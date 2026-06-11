import { describe, expect, it } from 'vitest';
import { applyDrillToChartConfig, canDrillDeeper, resolveDrillLevelDisplayName } from './drillDown';
import type { ChartConfig } from '../types/chart';

const drillConfig: ChartConfig = {
  chartType: 'bar',
  dimensions: [{ field_name: 'region' }],
  measures: [{ field_name: 'amount', aggregation: 'sum' }],
  drillDown: {
    enabled: true,
    levels: [
      { field_name: 'region', display_name: '地区' },
      { field_name: 'product', display_name: '产品' },
    ],
  },
};

describe('drillDown', () => {
  it('keeps configured dimension when drill stack is empty', () => {
    const cfg = applyDrillToChartConfig(
      {
        ...drillConfig,
        dimensions: [{ field_name: 'product', display_name: '产品' }],
      },
      [],
    );
    expect(cfg.dimensions?.[0]?.field_name).toBe('product');
  });

  it('switches dimension on stack depth', () => {
    const cfg = applyDrillToChartConfig(drillConfig, [
      { fieldName: 'region', value: '华东' },
    ]);
    expect(cfg.dimensions?.[0]?.field_name).toBe('product');
    expect(cfg.filters?.[0]).toEqual({ field_name: 'region', op: 'eq', value: '华东' });
  });

  it('can drill until last level', () => {
    expect(canDrillDeeper(drillConfig, [])).toBe(true);
    expect(canDrillDeeper(drillConfig, [{ fieldName: 'region', value: '华东' }])).toBe(false);
  });

  it('resolveDrillLevelDisplayName ignores legacy polluted drill label when slot exists', () => {
    const base: ChartConfig = {
      chartType: 'table',
      dimensions: [
        { field_name: 'region', display_name: '地区' },
        { field_name: 'product', display_name: '产品' },
      ],
      measures: [{ field_name: 'amount', aggregation: 'sum', alias: '销售额' }],
    };
    expect(
      resolveDrillLevelDisplayName(base, {
        field_name: 'region',
        display_name: '地区 (region)',
      }),
    ).toBe('地区');
  });

  it('resolves display_name from dataset fields when chart dimensions omit it', () => {
    const barOnlyRegion: ChartConfig = {
      chartType: 'bar',
      dimensions: [{ field_name: 'region', display_name: '地区' }],
      measures: [{ field_name: 'amount', aggregation: 'sum' }],
      drillDown: {
        enabled: true,
        levels: [{ field_name: 'region' }, { field_name: 'product' }],
      },
    };
    const datasetFields = [
      { fieldName: 'product', displayName: '产品', dataType: 'string', fieldRole: 'dimension' },
    ];
    const cfg = applyDrillToChartConfig(
      barOnlyRegion,
      [{ fieldName: 'region', value: '华东' }],
      datasetFields,
    );
    expect(cfg.dimensions?.[0]?.field_name).toBe('product');
    expect(cfg.dimensions?.[0]?.display_name).toBe('产品');
  });

  it('applyDrillToChartConfig uses safe display_name after drill click', () => {
    const tableDrill: ChartConfig = {
      chartType: 'table',
      dimensions: [
        { field_name: 'region', display_name: '地区' },
        { field_name: 'product', display_name: '产品' },
      ],
      measures: [
        { field_name: 'amount', aggregation: 'sum', alias: '销售额' },
        { field_name: 'quantity', aggregation: 'sum', alias: '数量' },
      ],
      drillDown: {
        enabled: true,
        levels: [
          { field_name: 'region', display_name: '地区 (region)' },
          { field_name: 'product', display_name: '产品 (product)' },
        ],
      },
    };
    const cfg = applyDrillToChartConfig(tableDrill, [{ fieldName: 'region', value: '华东' }]);
    expect(cfg.dimensions?.[0]?.display_name).toBe('产品');
    expect(cfg.filters?.[0]?.value).toBe('华东');
  });
});
