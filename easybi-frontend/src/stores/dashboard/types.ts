import type { DrillStackEntry } from '../../types/interaction';
import type {
  ChartItem,
  DashboardDetail,
  DashboardLayout,
  DashboardThemeConfig,
} from '../../types/dashboard';

export const MAX_HISTORY = 50;

export interface Snapshot {
  layoutConfig: DashboardLayout;
  charts: ChartItem[];
  themeConfig: DashboardThemeConfig;
  globalFilters: GlobalFilterValue[];
  linkageFilter: LinkageFilterState | null;
}

export type DesignerSliceData = {
  name: string;
  description: string;
  version: number;
  layoutConfig: DashboardLayout;
  themeConfig: DashboardThemeConfig;
  charts: ChartItem[];
  selectedWidgetId: string | null;
  selectedWidgetIds: string[];
  /** 右侧配置面板：仅显式打开时非空（取消选中即自动进入编辑） */
  configWidgetId: string | null;
  globalFilters: GlobalFilterValue[];
  linkageHighlight: string | null;
  linkageFilter: LinkageFilterState | null;
  drillStacks: Record<string, DrillStackEntry[]>;
  tabActiveKeys: Record<string, string>;
  history: Snapshot[];
  historyIndex: number;
  historyWidgetId: string | null;
  dirty: boolean;
  /** 布局坐标自上次 PATCH/全量保存后是否有未落库变更 */
  layoutDirty: boolean;
  layoutPatchEpoch: number;
  layoutMode: 'desktop' | 'mobile';
  snapEnabled: boolean;
  widgetClipboard: {
    widgets: DashboardLayout['widgets'];
    scope?: import('../../utils/widgetLayoutScope').WidgetCanvasScope;
  } | null;
  remoteLayoutConflict: { message: string; canPullRemote?: boolean } | null;
  /** 409 布局冲突且图表未保存时阻断 auto-patch，防止覆盖服务端 layout */
  layoutPatchBlocked: boolean;
};

export type LoadDashboardOptions = {
  fromServer?: boolean;
};

export interface GlobalFilterValue {
  widgetId: string;
  fieldName: string;
  value: string;
  valueTo?: string;
  values?: string[];
}

export interface LinkageFilterState {
  fieldName: string;
  value: string;
  sourceChartId: string;
}

export interface DashboardDesignerState extends DesignerSliceData {
  dashboardId: string | null;
  sliceCache: Record<string, DesignerSliceData>;
  bumpLayoutPatchEpoch: () => void;
  loadDashboard: (d: DashboardDetail, options?: LoadDashboardOptions) => void;
  switchDashboard: (d: DashboardDetail, options?: LoadDashboardOptions) => void;
  syncRemoteLayoutAfterConflict: (d: DashboardDetail) => void;
  pullRemoteLayoutAfterConflict: (d: DashboardDetail) => void;
  discardSliceCache: (id: string) => void;
  reset: () => void;
  setMeta: (name: string, description?: string) => void;
  setVersion: (v: number) => void;
  setThemeConfig: (patch: Partial<DashboardThemeConfig>) => void;
  setLayoutBackground: (background: string) => void;
  applyGridLayouts: (widgets: DashboardLayout['widgets']) => void;
  commitGridLayouts: (widgets: DashboardLayout['widgets']) => void;
  selectWidget: (widgetId: string | null) => void;
  selectWidgetWithModifier: (widgetId: string | null, additive: boolean) => void;
  clearWidgetSelection: () => void;
  nudgeSelectedWidgets: (dx: number, dy: number) => void;
  reorderSelectedWidgetsZ: (position: 'front' | 'back', widgetId?: string) => void;
  copySelectedWidgets: () => void;
  pasteWidgets: () => void;
  setLayoutMode: (mode: 'desktop' | 'mobile') => void;
  setGridCompactType: (compactType: 'vertical' | 'horizontal' | null) => void;
  setShowGridLines: (show: boolean) => void;
  setSnapEnabled: (enabled: boolean) => void;
  setPositionMode: (mode: import('../../types/dashboard').DashboardPositionMode, canvasWidth?: number) => void;
  setFreeMoveUnit: (moveUnit: number) => void;
  updateSelectedWidgetsFree: (patch: Partial<import('../../types/dashboard').WidgetFreeRect>) => void;
  alignSelectedWidgetsFree: (
    action: import('../../utils/layoutFree').FreeAlignAction,
    liveCanvasWidth?: number,
  ) => boolean;
  setFreeDesignHeight: (designHeight: number) => void;
  groupSelectedWidgets: () => void;
  dismissRemoteLayoutConflict: () => void;
  openWidgetConfig: (widgetId: string) => void;
  closeWidgetConfig: () => void;
  updateChart: (chartId: string, patch: Partial<ChartItem>) => void;
  addChart: (
    chartType: import('../../types/chart').ChartType,
    datasetId: string,
    title?: string,
    configPatch?: Partial<import('../../types/chart').ChartConfig>,
    placement?: import('../../utils/dashboardLayoutUtils').GridPlacement,
  ) => void;
  addFilterWidget: (
    config: import('../../types/dashboard').FilterConfig,
    placement?: import('../../utils/dashboardLayoutUtils').GridPlacement,
  ) => void;
  addTextWidget: (
    config?: Partial<import('../../types/dashboard').TextConfig>,
    placement?: import('../../utils/dashboardLayoutUtils').GridPlacement,
  ) => void;
  addImageWidget: (
    config?: Partial<import('../../types/dashboard').ImageConfig>,
    placement?: import('../../utils/dashboardLayoutUtils').GridPlacement,
  ) => void;
  addDividerWidget: (
    config?: Partial<import('../../types/dashboard').DividerConfig>,
    placement?: import('../../utils/dashboardLayoutUtils').GridPlacement,
  ) => void;
  addWebWidget: (
    config?: Partial<import('../../types/dashboard').WebConfig>,
    placement?: import('../../utils/dashboardLayoutUtils').GridPlacement,
  ) => void;
  addTabWidget: (
    tabs: import('../../types/dashboard').TabConfig['tabs'],
    placement?: import('../../utils/dashboardLayoutUtils').GridPlacement,
  ) => void;
  updateTabPaneLayout: (
    tabWidgetId: string,
    tabKey: string,
    widgets: import('../../types/dashboard').DashboardWidget[],
  ) => void;
  commitTabPaneLayout: (
    tabWidgetId: string,
    tabKey: string,
    widgets: import('../../types/dashboard').DashboardWidget[],
  ) => void;
  setTabActiveKey: (tabWidgetId: string, tabKey: string) => void;
  updateWidgetConfig: (widgetId: string, config: Record<string, unknown>) => void;
  updateWidgetLinkage: (
    widgetId: string,
    patch: {
      linkageOutput?: import('../../types/dashboard').LinkageRule[];
      linkageScope?: import('../../types/dashboard').LinkageScope;
    },
  ) => void;
  removeWidget: (widgetId: string) => void;
  setGlobalFilter: (
    widgetId: string,
    fieldName: string,
    value: string,
    valueTo?: string,
    values?: string[],
  ) => void;
  clearAllFilters: () => void;
  pushHistoryBeforeChartEdit: () => void;
  ensureWidgetEditHistory: (widgetId: string) => void;
  setLinkageFilter: (filter: LinkageFilterState | null) => void;
  clearLinkage: () => void;
  setDrillStack: (
    chartId: string,
    stackOrUpdater:
      | DrillStackEntry[]
      | ((prev: DrillStackEntry[]) => DrillStackEntry[]),
  ) => void;
  popDrillStack: (chartId: string, depth: number) => void;
  clearDrillStack: (chartId: string) => void;
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  markClean: () => void;
  markLayoutClean: () => void;
}

export type DashboardSetState = (
  partial:
    | Partial<DashboardDesignerState>
    | ((state: DashboardDesignerState) => Partial<DashboardDesignerState>),
) => void;

export type DashboardGetState = () => DashboardDesignerState;
