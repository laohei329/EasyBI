import type {
  DashboardThemeConfig,
  DashboardLayout,
  DashboardWidget,
} from '../../../types/dashboard';
import type { ChartItem } from '../../../types/dashboard';
import type { ChartQueryResult } from '../../../types/chart';
import type { DrillStackEntry } from '../../../types/interaction';
import type { GlobalFilterValue } from '../../../stores/useDashboardStore';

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
  onSelectWidget?: (widgetId: string | null) => void;
  onOpenWidgetConfig?: (widgetId: string) => void;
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
}
