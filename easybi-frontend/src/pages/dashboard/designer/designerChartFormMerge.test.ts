import { describe, expect, it } from 'vitest';
import { stripEmptyFieldBindings } from '../../../types/chart';
import type { ChartConfig } from '../../../types/chart';

/** 与 DesignerChartForm.applyFormToStore 中 mergedRaw 逻辑对齐 */
function mergeFormConfig(
  storeConfig: ChartConfig,
  formConfig: ChartConfig,
): ChartConfig {
  return stripEmptyFieldBindings({
    ...storeConfig,
    ...formConfig,
    chartType: 'table',
    dimensions: formConfig.dimensions ?? storeConfig.dimensions,
    measures: formConfig.measures ?? storeConfig.measures,
  });
}

describe('designerChartForm merge', () => {
  it('applies dimension removal from form instead of reverting to store', () => {
    const store: ChartConfig = {
      chartType: 'table',
      dimensions: [
        { field_name: 'region' },
        { field_name: 'product' },
        { field_name: 'amount', display_name: '销售额' },
      ],
      measures: [],
    };
    const form: ChartConfig = {
      chartType: 'table',
      dimensions: [{ field_name: 'region' }],
      measures: [],
    };
    const merged = mergeFormConfig(store, form);
    expect(merged.dimensions?.map((d) => d.field_name)).toEqual(['region']);
  });

  it('applies measure removal when switching grouped table back to detail', () => {
    const store: ChartConfig = {
      chartType: 'table',
      dimensions: [{ field_name: 'region' }],
      measures: [{ field_name: 'amount', aggregation: 'sum', alias: '销售额' }],
    };
    const form: ChartConfig = {
      chartType: 'table',
      dimensions: [{ field_name: 'region' }, { field_name: 'amount', display_name: '销售额' }],
      measures: [],
    };
    const merged = mergeFormConfig(store, form);
    expect(merged.measures).toEqual([]);
    expect(merged.dimensions?.map((d) => d.field_name)).toEqual(['region', 'amount']);
  });
});
