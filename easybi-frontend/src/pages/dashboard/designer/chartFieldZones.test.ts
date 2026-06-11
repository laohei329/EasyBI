import { describe, expect, it } from 'vitest';
import { tablePlugin } from '../../../plugins/charts/tablePlugin';
import { getChartFieldZones } from './chartFieldZones';

describe('getChartFieldZones table display columns', () => {

  it('detail table accepts any field in display columns', () => {
    const zones = getChartFieldZones('table', tablePlugin.editor, {
      chartType: 'table',
      dimensions: [{ field_name: 'region' }],
      measures: [],
    });
    const dimZone = zones.find((z) => z.key === 'dimensions');
    expect(dimZone?.accept).toBe('any');
    expect(dimZone?.label).toBe('显示列');
  });

  it('grouped table restricts display columns to dimensions', () => {
    const zones = getChartFieldZones('table', tablePlugin.editor, {
      chartType: 'table',
      dimensions: [{ field_name: 'region' }],
      measures: [{ field_name: 'amount', aggregation: 'sum' }],
    });
    const dimZone = zones.find((z) => z.key === 'dimensions');
    expect(dimZone?.accept).toBe('dimension');
    expect(dimZone?.label).toBe('维度');
  });
});
