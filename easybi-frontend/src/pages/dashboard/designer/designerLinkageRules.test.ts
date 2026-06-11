import { describe, expect, it } from 'vitest';
import { filterCompleteLinkageRules, hasIncompleteLinkageRules } from './designerLinkageRules';

describe('designerLinkageRules', () => {
  it('detects incomplete rules while user is adding a target', () => {
    expect(
      hasIncompleteLinkageRules([
        { sourceWidgetId: 'w1', sourceFieldId: 'region', targetWidgetId: '', targetFieldId: '' },
      ]),
    ).toBe(true);
  });

  it('filters only complete rules for persistence', () => {
    const rules = filterCompleteLinkageRules([
      { sourceWidgetId: 'w1', sourceFieldId: 'region', targetWidgetId: 'w2', targetFieldId: 'region' },
      { sourceWidgetId: 'w1', sourceFieldId: '', targetWidgetId: 'w3', targetFieldId: 'x' },
    ]);
    expect(rules).toHaveLength(1);
    expect(rules[0].targetWidgetId).toBe('w2');
  });
});
