import { beforeEach, describe, expect, it } from 'vitest';
import {
  designerInteractionActionsSelector,
  designerInteractionSelector,
  designerLayoutSelector,
  designerSessionActionsSelector,
  designerWidgetActionsSelector,
} from './useDesignerSelectors';
import { useDashboardStore } from '../stores/useDashboardStore';

describe('designer selectors', () => {
  beforeEach(() => {
    useDashboardStore.getState().reset();
  });

  it('designerLayoutSelector picks layout fields only', () => {
    useDashboardStore.setState({ dirty: true, version: 3, name: 'ignored' });
    const picked = designerLayoutSelector(useDashboardStore.getState());
    expect(picked.dirty).toBe(true);
    expect(picked.version).toBe(3);
    expect(picked).not.toHaveProperty('name');
  });

  it('designerInteractionSelector includes filters and drill stacks', () => {
    useDashboardStore.setState({
      globalFilters: [{ widgetId: 'f1', value: 'x' }],
      drillStacks: { c1: [] },
    });
    const picked = designerInteractionSelector(useDashboardStore.getState());
    expect(picked.globalFilters).toHaveLength(1);
    expect(picked.drillStacks).toHaveProperty('c1');
  });

  it('action selectors expose stable function references from store', () => {
    const state = useDashboardStore.getState();
    expect(typeof designerSessionActionsSelector(state).reset).toBe('function');
    expect(typeof designerWidgetActionsSelector(state).addChart).toBe('function');
    expect(typeof designerInteractionActionsSelector(state).setGlobalFilter).toBe('function');
  });
});
