import type { ChartItem, DashboardLayout, DashboardWidget, LinkageScope, LinkageRule } from '../types/dashboard';
import { flattenLayoutWidgets } from './dashboardLayoutUtils';
import type { LinkageFilter } from './dashboardQueryFilters';
import type { RuntimeFilter } from './dashboardQueryFilters';

export function normalizeLinkageFieldId(fieldId: string): string {
  return fieldId.startsWith('f-') ? fieldId.slice(2) : fieldId;
}

export function resolveLinkageScope(widget: DashboardWidget | undefined): LinkageScope {
  return widget?.linkageScope === 'explicit' ? 'explicit' : 'all';
}

export function filterCompleteLinkageRules(raw: LinkageRule[] | undefined): LinkageRule[] {
  return (raw ?? []).filter((r) => r?.targetWidgetId?.trim() && r?.sourceFieldId?.trim());
}

function widgetChartId(widget: DashboardWidget, charts: ChartItem[]): string | undefined {
  if (widget.refId) return widget.refId;
  return charts.find((c) => c.widgetId === widget.id)?.id;
}

function chartWidgetId(chartId: string, charts: ChartItem[]): string | undefined {
  return charts.find((c) => c.id === chartId)?.widgetId;
}

/** 从 layout 构建 widgetId → 出边目标 widgetId 列表 */
function linkageAdjacency(widgets: DashboardWidget[]): Map<string, string[]> {
  const adj = new Map<string, string[]>();
  for (const w of widgets) {
    for (const rule of w.linkageOutput ?? []) {
      const list = adj.get(w.id) ?? [];
      list.push(rule.targetWidgetId);
      adj.set(w.id, list);
    }
  }
  return adj;
}

/** 新增联动边是否形成环（source → target → … → source） */
export function wouldCreateLinkageCycle(
  widgets: DashboardWidget[],
  sourceWidgetId: string,
  newTargetWidgetId: string,
): boolean {
  if (sourceWidgetId === newTargetWidgetId) return true;
  const adj = linkageAdjacency(widgets);
  const visited = new Set<string>();
  const stack = [newTargetWidgetId];
  while (stack.length) {
    const cur = stack.pop()!;
    if (cur === sourceWidgetId) return true;
    if (visited.has(cur)) continue;
    visited.add(cur);
    for (const next of adj.get(cur) ?? []) {
      stack.push(next);
    }
  }
  return false;
}

/**
 * 按持久化的 linkageOutput 生成 chartFilters；无规则时回退为「除源图外全部图表」。
 */
export function linkageToChartFilters(
  layout: DashboardLayout,
  charts: ChartItem[],
  linkage: LinkageFilter | null,
  scopedChartIds?: Set<string>,
): Record<string, RuntimeFilter[]> {
  const keepChart = (chartId: string) => !scopedChartIds || scopedChartIds.has(chartId);
  if (!linkage?.value?.trim()) return {};

  const allWidgets = flattenLayoutWidgets(layout);
  const sourceWidgetId = chartWidgetId(linkage.sourceChartId, charts);
  const sourceWidget = sourceWidgetId
    ? allWidgets.find((w) => w.id === sourceWidgetId)
    : allWidgets.find((w) => w.refId === linkage.sourceChartId);

  const rules = sourceWidget?.linkageOutput;
  const fieldName = linkage.fieldName;
  const value = linkage.value;
  const scope = resolveLinkageScope(sourceWidget);

  if (scope === 'explicit' && (!rules || rules.length === 0)) {
    return {};
  }

  if (rules && rules.length > 0) {
    const map: Record<string, RuntimeFilter[]> = {};
    for (const rule of rules) {
      const srcField = normalizeLinkageFieldId(rule.sourceFieldId);
      if (srcField && fieldName && srcField !== fieldName) continue;
      const targetWidget = allWidgets.find((w) => w.id === rule.targetWidgetId);
      const targetChartId = targetWidget ? widgetChartId(targetWidget, charts) : undefined;
      if (!targetChartId || targetChartId === linkage.sourceChartId || !keepChart(targetChartId)) continue;
      const targetField = normalizeLinkageFieldId(rule.targetFieldId || rule.sourceFieldId || fieldName);
      const rf: RuntimeFilter = { fieldName: targetField, op: 'eq', value };
      map[targetChartId] = [...(map[targetChartId] ?? []), rf];
    }
    return map;
  }

  if (scope === 'explicit') {
    return {};
  }

  const map: Record<string, RuntimeFilter[]> = {};
  const rf: RuntimeFilter = { fieldName, op: 'eq', value };
  for (const c of charts) {
    if (c.id === linkage.sourceChartId || !keepChart(c.id)) continue;
    map[c.id] = [rf];
  }
  return map;
}
