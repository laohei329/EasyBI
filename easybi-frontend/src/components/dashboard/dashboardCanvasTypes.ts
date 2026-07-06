import type { ChartQueryResult } from '../../types/chart';
import type { DrillStackEntry } from '../../types/interaction';
import type {
  ChartItem,
  DashboardLayout,
  DashboardThemeConfig,
  DashboardWidget,
} from '../../types/dashboard';
import type { GlobalFilterValue } from '../../stores/useDashboardStore';
import type { ComponentDropPayload, GridPlacement } from '../../utils/dashboardLayoutUtils';
import type { FilterFieldValuesLoader } from '../../utils/filterFieldValues';
import type { DashboardQueryScopeOptions } from '../../utils/dashboardQueryScope';

/** 栅格与自由画布共享的 props（交互回调、数据上下文）。 */
export interface DashboardCanvasSharedProps {
  layout: DashboardLayout;
  themeConfig?: DashboardThemeConfig;
  charts: ChartItem[];
  queryMap?: Map<string, ChartQueryResult>;
  queryPending?: boolean;
  width: number;
  editable?: boolean;
  nested?: boolean;
  selectedWidgetId?: string | null;
  selectedWidgetIds?: string[];
  globalFilters?: GlobalFilterValue[];
  linkageHighlight?: string | null;
  layoutMode?: 'desktop' | 'mobile';
  dropContext?: { tabWidgetId?: string; tabKey?: string };
  onLayoutChange?: (widgets: DashboardWidget[]) => void;
  onLayoutCommit?: (widgets: DashboardWidget[]) => void;
  onSelectWidget?: (widgetId: string | null, options?: { additive?: boolean }) => void;
  onOpenWidgetConfig?: (widgetId: string) => void;
  onComponentDrop?: (payload: ComponentDropPayload, placement: GridPlacement) => void;
  tabActiveKeys?: Record<string, string>;
  onTabChange?: (tabWidgetId: string, tabKey: string) => void;
  onFilterChange?: (
    widgetId: string,
    fieldName: string,
    value: string,
    valueTo?: string,
    values?: string[],
  ) => void;
  onChartSliceClick?: (chartId: string, fieldName: string, value: string) => void;
  onClearLinkage?: () => void;
  drillStacks?: Record<string, DrillStackEntry[]>;
  onDrillPop?: (chartId: string, depth: number) => void;
  onDrillClear?: (chartId: string) => void;
  onTabPaneLayoutChange?: (tabWidgetId: string, tabKey: string, widgets: DashboardWidget[]) => void;
  onTabPaneLayoutCommit?: (tabWidgetId: string, tabKey: string, widgets: DashboardWidget[]) => void;
  /** 公开页等场景：覆盖默认 dataset field-values 加载器 */
  fieldValuesLoader?: FilterFieldValuesLoader;
  fieldValuesQueryKeyPrefix?: readonly unknown[];
  /** field-values 级联与查数共用的 Tab/viewport/layoutMode scope */
  filterQueryScope?: DashboardQueryScopeOptions;
  /** 全仪表盘 layout；Tab 内嵌画布用于级联父级查找（默认同 layout） */
  rootLayout?: DashboardLayout;
}

/** 栅格模式专有 props。 */
export interface DashboardGridOnlyProps {
  snapEnabled?: boolean;
  showGridLines?: boolean;
  compactTypeOverride?: 'vertical' | 'horizontal' | null;
}
