import { describe, expect, it } from 'vitest';
import { normalizeDatasetSubmit } from './datasetFormUtils';
import type { DatasetRequest } from '../../types/dataset';

const baseValues = (): DatasetRequest & { relations?: Parameters<typeof normalizeDatasetSubmit>[0]['relations'] } => ({
  name: 'sales',
  sourceId: 'src-1',
  datasetType: 'table',
  queryConfig: { table: 'orders' },
});

describe('normalizeDatasetSubmit', () => {
  it('parses union queries JSON string', () => {
    const queries = [{ sql: 'select 1' }];
    const result = normalizeDatasetSubmit({
      ...baseValues(),
      datasetType: 'union',
      queryConfig: { queries: JSON.stringify(queries) },
    });
    expect(result.queryConfig.queries).toEqual(queries);
  });

  it('throws on invalid union queries JSON', () => {
    expect(() =>
      normalizeDatasetSubmit({
        ...baseValues(),
        datasetType: 'union',
        queryConfig: { queries: 'not-json' },
      }),
    ).toThrow('UNION 子查询必须是合法 JSON 数组');
  });

  it('builds joinCondition from left/right fields', () => {
    const result = normalizeDatasetSubmit({
      ...baseValues(),
      datasetType: 'join_model',
      relations: [
        {
          leftTable: 'a',
          rightTable: 'b',
          joinType: 'inner',
          leftField: 'a_id',
          rightField: 'b_id',
          joinCondition: [],
        },
      ],
    });
    expect(result.relations?.[0]).toMatchObject({
      sortOrder: 0,
      joinCondition: [{ left_field: 'a_id', right_field: 'b_id', op: 'eq' }],
    });
  });

  it('preserves explicit joinCondition', () => {
    const joinCondition = [{ left_field: 'x', right_field: 'y', op: 'eq' }];
    const result = normalizeDatasetSubmit({
      ...baseValues(),
      datasetType: 'join_model',
      relations: [
        {
          leftTable: 'a',
          rightTable: 'b',
          joinType: 'left',
          joinCondition,
        },
      ],
    });
    expect(result.relations?.[0]?.joinCondition).toEqual(joinCondition);
  });
});
