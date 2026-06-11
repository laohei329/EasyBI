import type { DatasetRequest, DatasetRelation } from '../../types/dataset';

export type RelationFormRow = DatasetRelation & { leftField?: string; rightField?: string };

export function normalizeDatasetSubmit(
  values: DatasetRequest & { relations?: RelationFormRow[] },
): DatasetRequest {
  const next = { ...values, queryConfig: { ...values.queryConfig } };
  if (values.datasetType === 'union') {
    const raw = next.queryConfig.queries;
    if (typeof raw === 'string') {
      try {
        next.queryConfig.queries = JSON.parse(raw) as unknown;
      } catch {
        throw new Error('UNION 子查询必须是合法 JSON 数组');
      }
    }
  }
  if (values.relations?.length) {
    next.relations = values.relations.map((r: RelationFormRow, i) => ({
      leftTable: r.leftTable,
      rightTable: r.rightTable,
      joinType: r.joinType,
      sortOrder: i,
      joinCondition:
        r.joinCondition?.length > 0
          ? r.joinCondition
          : [
              {
                left_field: r.leftField ?? '',
                right_field: r.rightField ?? '',
                op: 'eq',
              },
            ],
    }));
  }
  return next;
}
