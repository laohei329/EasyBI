import type { DatasetField } from '../../../types/dataset';

export function isNumericField(field: DatasetField): boolean {
  if (field.fieldRole === 'measure') return true;
  const t = (field.dataType ?? '').toLowerCase();
  return (
    t.includes('int') ||
    t.includes('decimal') ||
    t.includes('float') ||
    t.includes('double') ||
    t.includes('num')
  );
}

export function isDateField(field: DatasetField): boolean {
  const t = (field.dataType ?? '').toLowerCase();
  return t.includes('date') || t.includes('time');
}

export const DATE_GRANULARITY_OPTIONS = [
  { value: 'day', label: '日' },
  { value: 'month', label: '月' },
  { value: 'year', label: '年' },
] as const;

export function defaultAggregation(field: DatasetField): string {
  return isNumericField(field) ? 'sum' : 'count';
}

export const NUMERIC_AGG_OPTIONS = [
  { value: 'sum', label: '求和' },
  { value: 'avg', label: '平均' },
  { value: 'count', label: '计数' },
  { value: 'max', label: '最大' },
  { value: 'min', label: '最小' },
] as const;

export const COUNT_AGG_OPTIONS = [{ value: 'count', label: '计数' }] as const;

export function aggregationOptions(field: DatasetField | undefined) {
  if (!field || !isNumericField(field)) {
    return [...COUNT_AGG_OPTIONS];
  }
  return [...NUMERIC_AGG_OPTIONS];
}
