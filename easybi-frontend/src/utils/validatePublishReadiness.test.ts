import { describe, expect, it } from 'vitest';
import type { ChartItem } from '../types/dashboard';
import { collectAnonymousPublishIssues } from './validatePublishReadiness';

const chart = (overrides: Partial<ChartItem>): ChartItem => ({
  id: 'c1',
  widgetId: 'w1',
  datasetId: 'ds1',
  chartType: 'bar',
  config: { chartType: 'bar', dimensions: [], measures: [] },
  ...overrides,
});

describe('collectAnonymousPublishIssues', () => {
  it('accepts public chart with publish_safe dataset', () => {
    const issues = collectAnonymousPublishIssues(
      [chart({})],
      new Map([['ds1', true]]),
    );
    expect(issues).toEqual([]);
  });

  it('rejects table and pivot chart types', () => {
    const issues = collectAnonymousPublishIssues(
      [
        chart({ chartType: 'table', config: { chartType: 'table', dimensions: [], measures: [] } }),
        chart({ id: 'c2', chartType: 'pivot', config: { chartType: 'pivot', rows: [], columns: [], measures: [] } }),
      ],
      new Map([['ds1', true]]),
    );
    expect(issues).toHaveLength(2);
    expect(issues[0]).toContain('表格');
    expect(issues[1]).toContain('透视表');
  });

  it('rejects dataset without publish_safe', () => {
    const issues = collectAnonymousPublishIssues(
      [chart({})],
      new Map([['ds1', false]]),
    );
    expect(issues[0]).toContain('publish_safe');
  });

  it('migrates legacy group_table to table', () => {
    const issues = collectAnonymousPublishIssues(
      [chart({ chartType: 'group_table', config: { chartType: 'group_table', dimensions: [], measures: [] } })],
      new Map([['ds1', true]]),
    );
    expect(issues[0]).toContain('表格');
  });
});
