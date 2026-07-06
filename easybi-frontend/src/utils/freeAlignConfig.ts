import type { MenuProps } from 'antd';
import type { DashboardLayout, DashboardWidget } from '../types/dashboard';
import type { FreeAlignAction } from './layoutFree';
import { getScopedWidgets, resolvePrimaryScope } from './widgetLayoutScope';

export type SelectionLayoutHint = 'row' | 'column' | 'mixed';

const LAYOUT_HINT_LABEL: Record<SelectionLayoutHint, string> = {
  row: '横向排列',
  column: '纵向排列',
  mixed: '混合排列',
};

/** 根据选区外接框与组件排布推断主方向，用于提示与智能重排 */
export function inferSelectionLayout(
  widgets: DashboardWidget[],
  selectedIds: Set<string>,
): SelectionLayoutHint {
  const selected = widgets.filter((w) => selectedIds.has(w.id) && w.free);
  if (selected.length < 2) return 'mixed';

  const rects = selected.map((w) => w.free!);
  const left = Math.min(...rects.map((r) => r.left));
  const right = Math.max(...rects.map((r) => r.left + r.width));
  const top = Math.min(...rects.map((r) => r.top));
  const bottom = Math.max(...rects.map((r) => r.top + r.height));
  const spanW = right - left;
  const spanH = bottom - top;
  const avgW = rects.reduce((s, r) => s + r.width, 0) / rects.length;
  const avgH = rects.reduce((s, r) => s + r.height, 0) / rects.length;

  if (spanW > spanH * 1.15 && spanW > avgW * 1.2) return 'row';
  if (spanH > spanW * 1.15 && spanH > avgH * 1.2) return 'column';
  return 'mixed';
}

export function getAlignSelectionContext(
  layout: DashboardLayout,
  widgetIds: string[],
  layoutMode: 'desktop' | 'mobile',
): { layoutHint: SelectionLayoutHint; selectionCount: number } | null {
  if (widgetIds.length < 2) return null;
  const scope = resolvePrimaryScope(layout, widgetIds, layoutMode);
  if (!scope) return null;
  const widgets = getScopedWidgets(layout, scope, layoutMode);
  const ids = new Set(widgetIds);
  return {
    layoutHint: inferSelectionLayout(widgets, ids),
    selectionCount: widgetIds.length,
  };
}

interface AlignActionMeta {
  label: string;
  /** 选区主方向不匹配时的提示（仍执行操作） */
  layoutMismatchHint?: Partial<Record<SelectionLayoutHint, string>>;
  /** 该方向下禁用（易重叠） */
  disableOnLayout?: SelectionLayoutHint[];
}

export const ALIGN_ACTION_META: Record<FreeAlignAction, AlignActionMeta> = {
  left: { label: '整组左对齐' },
  hcenter: { label: '整组水平居中' },
  right: { label: '整组右对齐' },
  top: { label: '整组顶对齐' },
  vcenter: { label: '整组垂直居中' },
  bottom: { label: '整组底对齐' },
  spreadH: { label: '铺满画布宽度' },
  spreadV: { label: '铺满设计视口高度' },
  relTop: {
    label: '顶边对齐',
    layoutMismatchHint: {
      column: '纵向排列时顶边对齐易重叠，建议使用「垂直均分」或「左边对齐」',
    },
    disableOnLayout: ['column'],
  },
  relBottom: {
    label: '底边对齐',
    layoutMismatchHint: {
      column: '纵向排列时底边对齐易重叠，建议使用「垂直均分」或「左边对齐」',
    },
    disableOnLayout: ['column'],
  },
  relMiddle: {
    label: '垂直居中（选区）',
    layoutMismatchHint: {
      column: '纵向排列时垂直居中易重叠，建议使用「水平居中（选区）」',
    },
    disableOnLayout: ['column'],
  },
  relHCenter: {
    label: '水平居中（选区）',
    layoutMismatchHint: {
      row: '横向排列时水平居中易重叠，建议使用「垂直居中（选区）」',
    },
    disableOnLayout: ['row'],
  },
  relLeft: {
    label: '左边对齐',
    layoutMismatchHint: {
      row: '横向排列时左边对齐会重叠，建议使用「水平均分」或「顶边对齐」',
    },
    disableOnLayout: ['row'],
  },
  relRight: {
    label: '右边对齐',
    layoutMismatchHint: {
      row: '横向排列时右边对齐会重叠，建议使用「水平均分」或「顶边对齐」',
    },
    disableOnLayout: ['row'],
  },
  distributeH: { label: '水平均分（保留首尾）' },
  distributeV: { label: '垂直均分（保留首尾）' },
  equalWidth: { label: '等宽并排' },
  equalHeight: { label: '等高排列' },
  equalSize: { label: '等大小' },
};

const RECOMMENDED_BY_LAYOUT: Record<SelectionLayoutHint, FreeAlignAction[]> = {
  row: ['distributeH', 'relTop', 'relMiddle', 'equalWidth', 'spreadH'],
  column: ['distributeV', 'relLeft', 'relHCenter', 'equalHeight', 'spreadV'],
  mixed: ['distributeH', 'distributeV', 'equalSize', 'relTop', 'relLeft'],
};

const RELATIVE_ACTION_ORDER: FreeAlignAction[] = [
  'distributeH',
  'distributeV',
  'relTop',
  'relBottom',
  'relMiddle',
  'relHCenter',
  'relLeft',
  'relRight',
];

const SIZE_ACTION_ORDER: FreeAlignAction[] = ['equalWidth', 'equalHeight', 'equalSize'];

export interface QuickAlignAction {
  action: FreeAlignAction;
  label: string;
}

export const QUICK_ALIGN_BY_LAYOUT: Record<SelectionLayoutHint, QuickAlignAction[]> = {
  row: [
    { action: 'distributeH', label: '水平均分' },
    { action: 'relTop', label: '顶边对齐' },
    { action: 'hcenter', label: '整组水平居中' },
  ],
  column: [
    { action: 'distributeV', label: '垂直均分' },
    { action: 'relLeft', label: '左边对齐' },
    { action: 'vcenter', label: '整组垂直居中' },
  ],
  mixed: [
    { action: 'distributeH', label: '水平均分' },
    { action: 'distributeV', label: '垂直均分' },
    { action: 'equalSize', label: '等大小' },
  ],
};

export function resolveLayoutMismatchHint(
  action: FreeAlignAction,
  hint: SelectionLayoutHint,
): string | undefined {
  return ALIGN_ACTION_META[action].layoutMismatchHint?.[hint];
}

export function isAlignActionDisabled(
  action: FreeAlignAction,
  hint: SelectionLayoutHint,
): boolean {
  return ALIGN_ACTION_META[action].disableOnLayout?.includes(hint) ?? false;
}

function isRecommended(action: FreeAlignAction, hint: SelectionLayoutHint): boolean {
  return RECOMMENDED_BY_LAYOUT[hint].includes(action);
}

function sortByRecommendation(actions: FreeAlignAction[], hint: SelectionLayoutHint): FreeAlignAction[] {
  const rec = RECOMMENDED_BY_LAYOUT[hint];
  return [...actions].sort((a, b) => {
    const ia = rec.indexOf(a);
    const ib = rec.indexOf(b);
    if (ia >= 0 && ib >= 0) return ia - ib;
    if (ia >= 0) return -1;
    if (ib >= 0) return 1;
    return 0;
  });
}

function formatMenuLabel(action: FreeAlignAction, hint: SelectionLayoutHint): string {
  const meta = ALIGN_ACTION_META[action];
  const parts: string[] = [];
  if (isRecommended(action, hint)) parts.push('★');
  parts.push(meta.label);
  if (isAlignActionDisabled(action, hint)) parts.push('(易重叠)');
  return parts.join(' ');
}

type AlignClick = (action: FreeAlignAction) => () => void;

export interface AlignMenuOptions {
  layoutHint: SelectionLayoutHint;
  selectionCount: number;
}

/** 分布对齐下拉菜单（按选区方向推荐排序，禁用易重叠项） */
export function buildFreeAlignMenu(
  align: AlignClick,
  options: AlignMenuOptions,
): MenuProps['items'] {
  const { layoutHint, selectionCount } = options;
  const hintLabel = LAYOUT_HINT_LABEL[layoutHint];

  const item = (key: FreeAlignAction) => {
    const disabled = isAlignActionDisabled(key, layoutHint);
    const meta = ALIGN_ACTION_META[key];
    return {
      key,
      label: formatMenuLabel(key, layoutHint),
      disabled,
      title: disabled ? meta.layoutMismatchHint?.[layoutHint] : undefined,
      onClick: disabled ? undefined : align(key),
    };
  };

  const canvasActions: FreeAlignAction[] = [
    'left',
    'hcenter',
    'right',
    'spreadH',
    'top',
    'vcenter',
    'bottom',
    'spreadV',
  ];

  const relativeActions = sortByRecommendation(RELATIVE_ACTION_ORDER, layoutHint);
  const sizeActions = sortByRecommendation(SIZE_ACTION_ORDER, layoutHint);

  return [
    {
      type: 'group' as const,
      label: `对齐到画布（${hintLabel} · ${selectionCount} 项）`,
      children: canvasActions.map((key) => item(key)),
    },
    {
      type: 'group' as const,
      label: '选区内对齐与分布',
      children: relativeActions.map((key) => item(key)),
    },
    {
      type: 'group' as const,
      label: '统一尺寸',
      children: sizeActions.map((key) => item(key)),
    },
  ];
}
