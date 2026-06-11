import {
  defaultLayout,
  syncLayoutWidgets,
} from '../../pages/dashboard/dashboardLayout';
import { parseThemeConfig, DEFAULT_DASHBOARD_THEME } from '../../utils/dashboardTheme';
import type { DashboardDetail } from '../../types/dashboard';
import type { TabConfig } from '../../types/dashboard';
import type { DesignerSliceData, DashboardDesignerState } from './types';
import { snapshotOf } from './historyHelpers';

export const initialDesignerSlice = {
  name: '',
  description: '',
  version: 1,
  layoutConfig: defaultLayout(),
  themeConfig: { ...DEFAULT_DASHBOARD_THEME },
  charts: [] as DashboardDesignerState['charts'],
  selectedWidgetId: null as string | null,
  configWidgetId: null as string | null,
  globalFilters: [] as DashboardDesignerState['globalFilters'],
  linkageHighlight: null as string | null,
  linkageFilter: null as DashboardDesignerState['linkageFilter'],
  drillStacks: {} as DashboardDesignerState['drillStacks'],
  tabActiveKeys: {} as DashboardDesignerState['tabActiveKeys'],
  history: [] as DashboardDesignerState['history'],
  historyIndex: -1,
  historyWidgetId: null as string | null,
  dirty: false,
  layoutPatchEpoch: 0,
};

export const initialState = {
  dashboardId: null as string | null,
  sliceCache: {} as Record<string, DesignerSliceData>,
  ...initialDesignerSlice,
};

export function buildSliceFromDetail(d: DashboardDetail): DesignerSliceData {
  const charts = (d.charts ?? []).map((c) => ({ ...c }));
  const layoutConfig = syncLayoutWidgets(d.layoutConfig ?? defaultLayout(), charts);
  const tabActiveKeys: Record<string, string> = {};
  for (const w of layoutConfig.widgets) {
    if (w.type === 'tab') {
      const cfg = w.config as unknown as TabConfig;
      tabActiveKeys[w.id] = cfg.tabs?.[0]?.key ?? '';
    }
  }
  const themeConfig = parseThemeConfig(d.themeConfig as Record<string, unknown> | undefined);
  const globalFilters: DashboardDesignerState['globalFilters'] = [];
  const linkageFilter: DashboardDesignerState['linkageFilter'] = null;
  const snap = snapshotOf({ layoutConfig, charts, themeConfig, globalFilters, linkageFilter });
  return {
    name: d.name,
    description: d.description ?? '',
    version: d.version,
    layoutConfig,
    themeConfig,
    charts,
    selectedWidgetId: null,
    configWidgetId: null,
    globalFilters,
    linkageHighlight: null,
    linkageFilter,
    drillStacks: {},
    tabActiveKeys,
    history: [snap],
    historyIndex: 0,
    historyWidgetId: null,
    dirty: false,
    layoutPatchEpoch: 0,
  };
}

export function captureSlice(state: DashboardDesignerState): DesignerSliceData {
  return {
    name: state.name,
    description: state.description,
    version: state.version,
    layoutConfig: state.layoutConfig,
    themeConfig: state.themeConfig,
    charts: state.charts,
    selectedWidgetId: state.selectedWidgetId,
    configWidgetId: state.configWidgetId,
    globalFilters: state.globalFilters,
    linkageHighlight: state.linkageHighlight,
    linkageFilter: state.linkageFilter,
    drillStacks: state.drillStacks,
    tabActiveKeys: state.tabActiveKeys,
    history: state.history,
    historyIndex: state.historyIndex,
    historyWidgetId: state.historyWidgetId,
    dirty: state.dirty,
    layoutPatchEpoch: state.layoutPatchEpoch,
  };
}

export { snapshotOf };
