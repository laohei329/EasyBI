import { describe, expect, it } from 'vitest';
import { validateChartConfig, validateForeignChartFields, formatForeignChartFieldWarnings } from './validateChartConfig';
import type { ChartConfig } from '../types/chart';

describe('validateChartConfig', () => {
  it('requires datasetId', () => {
    const config: ChartConfig = {
      chartType: 'bar',
      dimensions: [{ field_name: 'a' }],
      measures: [{ field_name: 'm', aggregation: 'sum' }],
    };
    const issues = validateChartConfig(config, 'bar');
    expect(issues.some((i) => i.field === 'datasetId')).toBe(true);
  });

  it('validates formatRules cell field on table', () => {
    const config: ChartConfig = {
      chartType: 'table',
      dimensions: [{ field_name: 'a' }],
      measures: [],
      formatRules: [{ target: 'cell', op: 'gt', value: 1 }],
    };
    const issues = validateChartConfig(config, 'table', { datasetId: 'ds1' });
    expect(issues.some((i) => i.field === 'formatRules')).toBe(true);
  });

  it('rejects cell formatRules on cartesian charts', () => {
    const config: ChartConfig = {
      chartType: 'bar',
      dimensions: [{ field_name: 'a' }],
      measures: [{ field_name: 'm', aggregation: 'sum' }],
      formatRules: [{ target: 'cell', field: 'm', op: 'gt', value: 1 }],
    };
    const issues = validateChartConfig(config, 'bar', { datasetId: 'ds1' });
    expect(issues.some((i) => i.message.includes('cell 条件格式'))).toBe(true);
  });

  it('rejects foreign barStyle on line chart', () => {
    const config: ChartConfig = {
      chartType: 'line',
      dimensions: [{ field_name: 'a' }],
      measures: [{ field_name: 'm', aggregation: 'sum' }],
      barStyle: { orientation: 'horizontal' },
    };
    const issues = validateForeignChartFields(config, 'line');
    expect(issues.some((i) => i.field === 'barStyle')).toBe(true);
  });

  it('rejects legacy conditionFormat fields', () => {
    const config = {
      chartType: 'bar' as const,
      dimensions: [{ field_name: 'a' }],
      measures: [{ field_name: 'm', aggregation: 'sum' as const }],
      conditionFormat: [{ op: 'gt' as const, value: 1 }],
    } as ChartConfig & { conditionFormat: unknown[] };
    const issues = validateChartConfig(config, 'bar', { datasetId: 'ds1' });
    expect(issues.some((i) => i.message.includes('formatRules'))).toBe(true);
  });

  it('formatForeignChartFieldWarnings returns message for foreign fields', () => {
    const config: ChartConfig = {
      chartType: 'line',
      dimensions: [{ field_name: 'a' }],
      measures: [{ field_name: 'm', aggregation: 'sum' }],
      barStyle: { orientation: 'horizontal' },
    };
    expect(formatForeignChartFieldWarnings(config, 'line')).toContain('barStyle');
  });
});
