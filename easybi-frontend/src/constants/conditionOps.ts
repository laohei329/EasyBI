/** 条件格式 / 系列着色 共用比较运算符 */
export const CONDITION_OP_OPTIONS = [
  { value: 'gt', label: '大于' },
  { value: 'gte', label: '大于等于' },
  { value: 'lt', label: '小于' },
  { value: 'lte', label: '小于等于' },
  { value: 'eq', label: '等于' },
] as const;

export type ConditionOp = (typeof CONDITION_OP_OPTIONS)[number]['value'];
