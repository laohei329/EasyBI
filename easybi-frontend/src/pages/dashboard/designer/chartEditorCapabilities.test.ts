import { describe, expect, it } from 'vitest';
import { resolveChartEditorMeta } from './chartEditorCapabilities';
import { getChartFieldZones } from './chartFieldZones';

describe('resolveChartEditorMeta', () => {
  it('falls back to chartTypeRequirements when kpi plugin is not preloaded', () => {
    const meta = resolveChartEditorMeta('kpi');
    expect(meta).toBeDefined();
    expect(meta?.showMeasures).toBe(true);
    expect(meta?.showDimensions).toBe(false);

    const zones = getChartFieldZones('kpi', meta);
    expect(zones).toHaveLength(1);
    expect(zones[0]?.key).toBe('measures');
    expect(zones[0]?.label).toBe('指标');
  });
});
