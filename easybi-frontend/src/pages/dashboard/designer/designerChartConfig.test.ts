import { describe, expect, it } from 'vitest';
import { LEGACY_GROUP_TABLE_CHART_TYPE } from '../../../types/chart';
import {
  defaultFormatTarget,
  isCartesianFamily,
  isTabularFamily,
} from './designerChartConfig';

describe('designerChartConfig', () => {
  it('defaultFormatTarget uses table family for cell', () => {
    expect(defaultFormatTarget('table')).toBe('cell');
    expect(defaultFormatTarget(LEGACY_GROUP_TABLE_CHART_TYPE)).toBe('cell');
    expect(defaultFormatTarget('bar')).toBe('series');
  });

  it('family helpers', () => {
    expect(isCartesianFamily('combo')).toBe(true);
    expect(isTabularFamily('table')).toBe(true);
    expect(isTabularFamily('pie')).toBe(false);
  });
});
