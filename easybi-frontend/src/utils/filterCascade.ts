import type { DashboardLayout, DashboardWidget, FilterConfig } from '../types/dashboard';
import type { GlobalFilterValue } from '../stores/useDashboardStore';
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
): FilterCascadeQuery | null {
  const from = config.cascadeFrom;
  if (!from?.widgetId) return null;

  const parentWidget = layout.widgets.find((w) => w.id === from.widgetId);
  if (!parentWidget) return null;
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
  return layout.widgets
    .filter(
      (w) =>
        w.type === 'filter' &&
        (w.config as FilterConfig)?.cascadeFrom?.widgetId === parentWidgetId,
    )
    .map((w) => w.id);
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
