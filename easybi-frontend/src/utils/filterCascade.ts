import type { DashboardLayout, DashboardWidget, FilterConfig } from '../types/dashboard';
import type { GlobalFilterValue } from '../stores/useDashboardStore';
import { findLayoutWidget, iterateFilterWidgets } from './dashboardLayoutUtils';
import {
  resolveScopedFilterWidgetIds,
  type DashboardQueryScopeOptions,
} from './dashboardQueryScope';
import { selectFilterValues } from './globalFilterState';

export interface FilterCascadeQuery {
  cascadeField: string;
  cascadeValue?: string;
  cascadeValues?: string[];
}

export function filterConfigOf(widget: DashboardWidget): FilterConfig | undefined {
  if (widget.type !== 'filter') return undefined;
  return widget.config as FilterConfig;
}

/** 解析级联约束：上级筛选器当前值 → 本字段选项查询条件 */
export function resolveFilterCascadeQuery(
  config: FilterConfig,
  layout: DashboardLayout,
  globalFilters: GlobalFilterValue[],
  queryScope?: DashboardQueryScopeOptions,
): FilterCascadeQuery | null {
  const from = config.cascadeFrom;
  if (!from?.widgetId) return null;

  const parentWidget = findLayoutWidget(layout, from.widgetId);
  if (!parentWidget) return null;
  if (queryScope) {
    const scopedIds = resolveScopedFilterWidgetIds(layout, queryScope);
    if (!scopedIds.has(from.widgetId)) return null;
  }
  const parentCfg = filterConfigOf(parentWidget);
  if (!parentCfg?.fieldName) return null;

  const parentGf = globalFilters.find((f) => f.widgetId === from.widgetId);
  const parentValues = selectFilterValues(parentGf);
  if (!parentValues?.length) return null;

  const linkField = from.linkFieldName?.trim() || parentCfg.fieldName;
  if (parentValues.length === 1) {
    return { cascadeField: linkField, cascadeValue: parentValues[0] };
  }
  return { cascadeField: linkField, cascadeValues: parentValues };
}

export function listCascadeChildWidgetIds(layout: DashboardLayout, parentWidgetId: string): string[] {
  const out: string[] = [];
  iterateFilterWidgets(layout, (w) => {
    if (
      w.type === 'filter' &&
      (w.config as FilterConfig)?.cascadeFrom?.widgetId === parentWidgetId
    ) {
      out.push(w.id);
    }
  });
  return out;
}

/** 上级筛选变更时，清空所有下级级联筛选器的值（含多级） */
export function clearCascadeDescendantFilters(
  layout: DashboardLayout,
  rootWidgetId: string,
  globalFilters: GlobalFilterValue[],
): GlobalFilterValue[] {
  let result = globalFilters;
  const queue = [rootWidgetId];
  const cleared = new Set<string>();

  while (queue.length > 0) {
    const parentId = queue.shift()!;
    for (const childId of listCascadeChildWidgetIds(layout, parentId)) {
      if (cleared.has(childId)) continue;
      cleared.add(childId);
      queue.push(childId);
      result = result.map((f) =>
        f.widgetId === childId
          ? { ...f, value: '', valueTo: '', values: undefined }
          : f,
      );
    }
  }
  return result;
}

/** 重置全部筛选器：同步 layout 内 filter 列表并清空级联下级 */
export function resetAllGlobalFilters(
  layout: DashboardLayout,
  globalFilters: GlobalFilterValue[],
): GlobalFilterValue[] {
  const byId = new Map(globalFilters.map((f) => [f.widgetId, f]));
  iterateFilterWidgets(layout, (w) => {
    const cfg = filterConfigOf(w);
    if (!cfg?.fieldName) return;
    byId.set(w.id, {
      widgetId: w.id,
      fieldName: cfg.fieldName,
      value: '',
      valueTo: '',
      values: undefined,
    });
  });
  let next = [...byId.values()];
  for (const f of globalFilters) {
    if (f.value?.trim() || f.valueTo?.trim() || (f.values?.length ?? 0) > 0) {
      next = clearCascadeDescendantFilters(layout, f.widgetId, next);
    }
  }
  return next;
}
