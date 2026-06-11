import { describe, expect, it } from 'vitest';
import type { ChartConfig } from '../types/chart';
import { LEGACY_GROUP_TABLE_CHART_TYPE } from '../types/chart';
import {
  isDetailTableMode,
  isGroupedTableMode,
  tableDimensionLabel,
  validateTableChartSlots,
} from './tableChartMode';

describe('tableChartMode', () => {
  it('detects detail vs grouped mode', () => {
    const detail: ChartConfig = {
      chartType: 'table',
      dimensions: [{ field_name: 'a' }, { field_name: 'b' }],
      measures: [],
    };
    const grouped: ChartConfig = {
      chartType: 'table',
      dimensions: [{ field_name: 'region' }],
      measures: [{ field_name: 'amount', aggregation: 'sum' }],
    };
    expect(isGroupedTableMode(detail)).toBe(false);
    expect(isDetailTableMode(detail)).toBe(true);
    expect(isGroupedTableMode(grouped)).toBe(true);
    expect(isDetailTableMode(grouped)).toBe(false);
    expect(
      isGroupedTableMode(
        { chartType: 'table', dimensions: [{ field_name: 'a' }], measures: [] },
        LEGACY_GROUP_TABLE_CHART_TYPE,
      ),
    ).toBe(false);
    expect(
      isGroupedTableMode(
        {
          chartType: 'table',
          dimensions: [{ field_name: 'a' }],
          measures: [{ field_name: 'm', aggregation: 'sum' }],
        },
        LEGACY_GROUP_TABLE_CHART_TYPE,
      ),
    ).toBe(true);
  });

  it('switches dimension slot label by mode', () => {
    const detail: ChartConfig = {
      chartType: 'table',
      dimensions: [{ field_name: 'a' }],
      measures: [],
    };
    const grouped: ChartConfig = {
      chartType: 'table',
      dimensions: [{ field_name: 'region' }],
      measures: [{ field_name: 'amount', aggregation: 'sum' }],
    };
    expect(tableDimensionLabel(detail)).toBe('显示列');
    expect(tableDimensionLabel(grouped)).toBe('维度');
  });

  it('validates detail and grouped slot rules', () => {
    const detailOk: ChartConfig = {
      chartType: 'table',
      dimensions: [{ field_name: 'a' }],
      measures: [],
    };
    expect(validateTableChartSlots(detailOk, 'table')).toHaveLength(0);

    const detailEmpty: ChartConfig = {
      chartType: 'table',
      dimensions: [],
      measures: [],
    };
    expect(validateTableChartSlots(detailEmpty, 'table')[0]?.field).toBe('显示列');

    const groupedOk: ChartConfig = {
      chartType: 'table',
      dimensions: [{ field_name: 'region' }, { field_name: 'product' }],
      measures: [{ field_name: 'amount', aggregation: 'sum' }],
    };
    expect(validateTableChartSlots(groupedOk, 'table')).toHaveLength(0);

    const groupedNoMeasure: ChartConfig = {
      chartType: 'table',
      dimensions: [{ field_name: 'a' }, { field_name: 'b' }],
      measures: [],
    };
    expect(validateTableChartSlots(groupedNoMeasure, 'table')).toHaveLength(0);
  });
});
