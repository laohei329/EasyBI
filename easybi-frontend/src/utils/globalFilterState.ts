import type { GlobalFilterValue } from '../stores/useDashboardStore';

/** 合并筛选器变更，清空时正确重置 value / valueTo / values */
export function applyGlobalFilterChange(
  prev: GlobalFilterValue[],
  widgetId: string,
  fieldName: string,
  value: string,
  valueTo?: string,
  values?: string[],
): GlobalFilterValue[] {
  const existing = prev.find((f) => f.widgetId === widgetId);
  const next: GlobalFilterValue = { widgetId, fieldName, value: value ?? '' };

  if (valueTo !== undefined) {
    next.valueTo = valueTo;
  } else if (existing && value) {
    next.valueTo = existing.valueTo ?? '';
  } else {
    next.valueTo = '';
  }

  if (values !== undefined) {
    next.values = values.length > 0 ? values : undefined;
  } else if (value) {
    next.values = undefined;
  } else {
    next.values = undefined;
  }

  if (!existing) return [...prev, next];
  return prev.map((f) => (f.widgetId === widgetId ? next : f));
}

/** 下拉筛选当前选中值（兼容旧单值 value 与新多选 values） */
export function selectFilterValues(gf?: GlobalFilterValue): string[] | undefined {
  if (gf?.values?.length) return gf.values;
  if (gf?.value?.trim()) return [gf.value];
  return undefined;
}
