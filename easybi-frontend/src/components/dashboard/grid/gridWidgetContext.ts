import type {
  DashboardThemeConfig,
  DashboardLayout,
  DashboardWidget,
} from '../../../types/dashboard';
import type { ChartItem } from '../../../types/dashboard';
import type { ChartQueryResult } from '../../../types/chart';
import type { DrillStackEntry } from '../../../types/interaction';
import type { GlobalFilterValue } from '../../../stores/useDashboardStore';
import type { DashboardCanvasSharedProps } from '../dashboardCanvasTypes';
import type { FilterFieldValuesLoader } from '../../../utils/filterFieldValues';
import type { DashboardQueryScopeOptions } from '../../../utils/dashboardQueryScope';

export interface GridWidgetRenderContext {
  widget: DashboardWidget;
  selected: boolean;
  editable: boolean;
  border: string;
  themeConfig?: DashboardThemeConfig;
  layout: DashboardLayout;
  charts: ChartItem[];
  queryMap?: Map<string, ChartQueryResult>;
  queryPending?: boolean;
  globalFilters: GlobalFilterValue[];
  linkageHighlight?: string | null;
  tabActiveKeys: Record<string, string>;
  drillStacks: Record<string, DrillStackEntry[]>;
  primaryColor: string;
  selectedWidgetId?: string | null;
  selectedWidgetIds?: string[];
  snapEnabled?: boolean;
  showGridLines?: boolean;
  /** 自由画布由外层统一处理点击选中，避免与 Ctrl 多选重复 toggle */
  suppressClickSelect?: boolean;
  nestedWidth?: number;
  onSelectWidget?: (widgetId: string | null, options?: { additive?: boolean }) => void;
  onOpenWidgetConfig?: (widgetId: string) => void;
  onTabPaneLayoutChange?: (tabWidgetId: string, tabKey: string, widgets: DashboardWidget[]) => void;
  onTabPaneLayoutCommit?: (tabWidgetId: string, tabKey: string, widgets: DashboardWidget[]) => void;
  onTabChange?: (tabWidgetId: string, tabKey: string) => void;
  onFilterChange?: (
    widgetId: string,
    fieldName: string,
    value: string,
    valueTo?: string,
    values?: string[],
  ) => void;
  onChartSliceClick?: (chartId: string, fieldName: string, value: string) => void;
  onDrillPop?: (chartId: string, depth: number) => void;
  onDrillClear?: (chartId: string) => void;
  fieldValuesLoader?: FilterFieldValuesLoader;
  fieldValuesQueryKeyPrefix?: readonly unknown[];
  filterQueryScope?: DashboardQueryScopeOptions;
  layoutMode?: 'desktop' | 'mobile';
  /** 全仪表盘 layout，Tab 内嵌级联查找父筛选器用 */
  rootLayout: DashboardLayout;
}

type BuildRenderContextOptions = Pick<
  DashboardCanvasSharedProps,
  | 'themeConfig'
  | 'layout'
  | 'charts'
  | 'queryMap'
  | 'queryPending'
  | 'globalFilters'
  | 'linkageHighlight'
  | 'tabActiveKeys'
  | 'drillStacks'
  | 'selectedWidgetId'
  | 'selectedWidgetIds'
  | 'onSelectWidget'
  | 'onOpenWidgetConfig'
  | 'onTabChange'
  | 'onFilterChange'
  | 'onChartSliceClick'
  | 'onDrillPop'
  | 'onDrillClear'
  | 'onTabPaneLayoutChange'
  | 'onTabPaneLayoutCommit'
  | 'fieldValuesLoader'
  | 'fieldValuesQueryKeyPrefix'
  | 'filterQueryScope'
  | 'layoutMode'
  | 'rootLayout'
> & {
  widget: DashboardWidget;
  selected: boolean;
  editable: boolean;
  border: string;
  primaryColor: string;
  nestedWidth?: number;
  snapEnabled?: boolean;
  showGridLines?: boolean;
  suppressClickSelect?: boolean;
};

/** 栅格/自由画布共享：构造 renderDashboardGridWidget 上下文。 */
export function buildGridWidgetRenderContext(
  shared: BuildRenderContextOptions,
): GridWidgetRenderContext {
  return {
    widget: shared.widget,
    selected: shared.selected,
    editable: shared.editable,
    border: shared.border,
    themeConfig: shared.themeConfig,
    layout: shared.layout,
    charts: shared.charts,
    queryMap: shared.queryMap,
    queryPending: shared.queryPending,
    globalFilters: shared.globalFilters ?? [],
    linkageHighlight: shared.linkageHighlight,
    tabActiveKeys: shared.tabActiveKeys ?? {},
    drillStacks: shared.drillStacks ?? {},
    primaryColor: shared.primaryColor,
    selectedWidgetId: shared.selectedWidgetId,
    selectedWidgetIds: shared.selectedWidgetIds,
    snapEnabled: shared.snapEnabled,
    showGridLines: shared.showGridLines,
    suppressClickSelect: shared.suppressClickSelect,
    nestedWidth: shared.nestedWidth,
    onSelectWidget: shared.onSelectWidget,
    onOpenWidgetConfig: shared.onOpenWidgetConfig,
    onTabChange: shared.onTabChange,
    onFilterChange: shared.onFilterChange,
    onChartSliceClick: shared.onChartSliceClick,
    onDrillPop: shared.onDrillPop,
    onDrillClear: shared.onDrillClear,
    onTabPaneLayoutChange: shared.onTabPaneLayoutChange,
    onTabPaneLayoutCommit: shared.onTabPaneLayoutCommit,
    fieldValuesLoader: shared.fieldValuesLoader,
    fieldValuesQueryKeyPrefix: shared.fieldValuesQueryKeyPrefix,
    filterQueryScope: shared.filterQueryScope,
    layoutMode: shared.layoutMode,
    rootLayout: shared.rootLayout ?? shared.layout,
  };
}
