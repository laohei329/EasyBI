import { describe, expect, it } from 'vitest';
import {
  buildChartButtonItems,
  buildFilterPresetsFromFields,
  pickPresetDimensionFields,
} from './componentPanelUtils';

describe('ComponentPanel utils (左侧组件面板)', () => {
  it('buildChartButtonItems splits bar into vertical and horizontal', () => {
    const items = buildChartButtonItems([
      { type: 'bar', label: '柱/条形图' },
      { type: 'line', label: '折线图' },
    ]);
    expect(items).toHaveLength(3);
    expect(items[0]).toMatchObject({ key: 'bar-v', type: 'bar', configPatch: { barStyle: { orientation: 'vertical' } } });
    expect(items[1]).toMatchObject({ key: 'bar-h', configPatch: { barStyle: { orientation: 'horizontal' } } });
    expect(items[2]).toMatchObject({ key: 'line', type: 'line' });
  });

  it('buildFilterPresetsFromFields builds six preset types when fields sufficient', () => {
    const presets = buildFilterPresetsFromFields(
      'ds-1',
      [
        { fieldName: 'region', displayName: '地区', fieldRole: 'dimension' },
        { fieldName: 'order_date', fieldRole: 'dimension' },
        { fieldName: 'product', fieldRole: 'dimension' },
      ],
      [{ fieldName: 'amount', fieldRole: 'measure' }],
    );
    const types = presets.map((p) => p.config.filterType);
    expect(types).toContain('select');
    expect(types).toContain('tree');
    expect(types).toContain('dateRange');
    expect(types).toContain('range');
    expect(types).toContain('button');
    expect(types).toContain('input');
    expect(presets.find((p) => p.label === '滑块筛选')?.config.rangeVariant).toBe('slider');
  });

  it('returns empty presets without dataset or dimensions', () => {
    expect(buildFilterPresetsFromFields('', [{ fieldName: 'x' }], [])).toEqual([]);
    expect(buildFilterPresetsFromFields('ds-1', [], [])).toEqual([]);
  });

  it('pickPresetDimensionFields caps and excludes measures', () => {
    const fields = [
      { fieldName: 'a', fieldRole: 'dimension' },
      { fieldName: 'b', fieldRole: 'measure' },
      { fieldName: 'c', fieldRole: 'dimension' },
      { fieldName: 'd', fieldRole: 'dimension' },
      { fieldName: 'e', fieldRole: 'dimension' },
      { fieldName: 'f', fieldRole: 'dimension' },
      { fieldName: 'g', fieldRole: 'dimension' },
    ];
    expect(pickPresetDimensionFields(fields, 5)).toHaveLength(5);
    expect(pickPresetDimensionFields(fields, 5).every((f) => f.fieldRole !== 'measure')).toBe(true);
  });
});
