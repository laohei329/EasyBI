import type {
  ChartItem,
  DashboardLayout,
  DashboardWidget,
} from '../types/dashboard';
import { flattenLayoutWidgets, validateLayoutGeometry } from './dashboardLayoutUtils';
import { isFreePositionMode, validateFreeLayoutGeometry } from './layoutFree';
import { wouldCreateLinkageCycle } from './linkageRules';
import { validateExternalUrl } from './webUrl';
import {
  parseFilterConfig,
  parseImageConfig,
  parseTabConfig,
  parseTextConfig,
  parseWebConfig,
} from './widgetConfig';

export interface LayoutValidationIssue {
  field?: string;
  message: string;
}

function widgetLabel(w: DashboardWidget): string {
  const cfg = w.config as { label?: string; title?: string; content?: string } | undefined;
  return cfg?.label ?? cfg?.title ?? cfg?.content?.slice(0, 12) ?? w.id;
}

import { normalizeLinkageFieldId } from './linkageRules';

const LINKAGE_FIELD_PATTERN = /^[a-zA-Z_][a-zA-Z0-9_]{0,63}$/;

function validateLinkageFieldId(fieldId: string | undefined, label: string): string | null {
  if (!fieldId?.trim()) return `${label}：须指定字段`;
  const normalized = normalizeLinkageFieldId(fieldId.trim());
  if (!LINKAGE_FIELD_PATTERN.test(normalized)) {
    return `${label}：字段名格式无效`;
  }
  return null;
}

function validateLinkageRules(
  widget: DashboardWidget,
  widgets: DashboardWidget[],
  chartWidgetIds: Set<string>,
): LayoutValidationIssue[] {
  const issues: LayoutValidationIssue[] = [];
  const rules = widget.linkageOutput ?? [];
  for (let i = 0; i < rules.length; i++) {
    const r = rules[i];
    const prefix = `联动规则 ${i + 1}`;
    if (r.sourceWidgetId?.trim() && r.sourceWidgetId !== widget.id) {
      issues.push({ message: `${prefix}：sourceWidgetId 须与当前组件一致` });
    }
    if (!r.targetWidgetId?.trim()) {
      issues.push({ message: `${prefix}：须指定目标图表` });
      continue;
    }
    if (!chartWidgetIds.has(r.targetWidgetId)) {
      issues.push({ message: `${prefix}：目标图表不存在或已删除` });
    }
    const sourceFieldIssue = validateLinkageFieldId(r.sourceFieldId, `${prefix}（源字段）`);
    if (sourceFieldIssue) issues.push({ message: sourceFieldIssue });
    if (r.targetFieldId?.trim()) {
      const targetFieldIssue = validateLinkageFieldId(r.targetFieldId, `${prefix}（目标字段）`);
      if (targetFieldIssue) issues.push({ message: targetFieldIssue });
    }
    if (wouldCreateLinkageCycle(widgets, widget.id, r.targetWidgetId)) {
      issues.push({ message: `${prefix}：联动不能形成环路` });
    }
  }
  return issues;
}

function validateFilterTargets(
  widget: DashboardWidget,
  chartWidgetIds: Set<string>,
): LayoutValidationIssue[] {
  const cfg = parseFilterConfig(widget.config);
  const targets = cfg.targetChartIds;
  if (!targets?.length) return [];
  const issues: LayoutValidationIssue[] = [];
  for (const tid of targets) {
    if (!chartWidgetIds.has(tid)) {
      issues.push({
        field: 'targetChartIds',
        message: `影响范围包含不存在的图表组件「${tid}」`,
      });
    }
  }
  return issues;
}

export function validateLayoutWidget(
  widget: DashboardWidget,
  ctx: {
    widgetIds: Set<string>;
    chartWidgetIds: Set<string>;
    allWidgets: DashboardWidget[];
  },
): LayoutValidationIssue[] {
  const label = widgetLabel(widget);
  const issues: LayoutValidationIssue[] = [];

  if (widget.type === 'image') {
    const cfg = parseImageConfig(widget.config);
    const err = validateExternalUrl(cfg.url, '图片 URL');
    if (err) issues.push({ field: 'url', message: err });
  }

  if (widget.type === 'web') {
    const cfg = parseWebConfig(widget.config);
    const err = validateExternalUrl(cfg.url, 'Web 页面 URL');
    if (err) issues.push({ field: 'url', message: err });
  }

  if (widget.type === 'text') {
    const cfg = parseTextConfig(widget.config);
    if (!cfg.content?.trim()) {
      issues.push({ field: 'content', message: '文本内容不能为空' });
    }
  }

  if (widget.type === 'tab') {
    const cfg = parseTabConfig(widget.config);
    const tabs = cfg.tabs ?? [];
    if (tabs.length === 0) {
      issues.push({ field: 'tabs', message: 'Tab 至少包含一个页签' });
    }
    for (const tab of tabs) {
      if (!tab.key?.trim()) {
        issues.push({ field: 'tabs', message: 'Tab 页签 key 不能为空' });
      }
      if (!tab.label?.trim()) {
        issues.push({ field: 'tabs', message: 'Tab 页签标题不能为空' });
      }
      for (const wid of tab.widgetIds ?? []) {
        if (wid === widget.id) {
          issues.push({ field: 'tabs', message: 'Tab 不能包含自身' });
        } else if (!ctx.widgetIds.has(wid)) {
          issues.push({ field: 'tabs', message: `Tab「${tab.label ?? tab.key}」引用了不存在的组件「${wid}」` });
        }
      }
    }
  }

  if (widget.type === 'filter') {
    issues.push(...validateFilterTargets(widget, ctx.chartWidgetIds));
  }

  if (widget.type === 'chart') {
    issues.push(...validateLinkageRules(widget, ctx.allWidgets, ctx.chartWidgetIds));
  }

  return issues.map((i) => ({
    ...i,
    message: i.message.startsWith('联动') || i.message.startsWith('影响')
      ? i.message
      : `${label}：${i.message}`,
  }));
}

/** 校验 layout 内全部非 chart 数据组件（保存前与后端 LayoutConfigValidator 对齐） */
export function validateLayoutWidgets(
  layout: DashboardLayout,
  _charts: ChartItem[],
): LayoutValidationIssue[] {
  const widgets = flattenLayoutWidgets(layout);
  const widgetIds = new Set(widgets.map((w) => w.id));
  const chartWidgetIds = new Set(widgets.filter((w) => w.type === 'chart').map((w) => w.id));
  const ctx = { widgetIds, chartWidgetIds, allWidgets: widgets };
  const issues: LayoutValidationIssue[] = [];
  for (const w of widgets) {
    if (w.type === 'chart' || w.type === 'filter' || w.type === 'text' || w.type === 'image' || w.type === 'web' || w.type === 'tab') {
      issues.push(...validateLayoutWidget(w, ctx));
    }
  }
  if (isFreePositionMode(layout)) {
    for (const g of validateFreeLayoutGeometry(layout)) {
      issues.push({ message: g.message });
    }
  } else {
    for (const g of validateLayoutGeometry(layout)) {
      issues.push({ message: g.message });
    }
  }
  return issues;
}
