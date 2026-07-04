import { create } from 'zustand';
import { defaultLayout } from '../pages/dashboard/dashboardLayout';
import type { DashboardDesignerState } from './dashboard/types';
import { initialState } from './dashboard/sliceBuilders';
import { createLayoutActions, createChartEditActions } from './dashboard/layoutActions';
import { createWidgetActions } from './dashboard/widgetActions';
import { createSessionActions, createInteractionActions } from './dashboard/interactionActions';
import { createSelectionActions } from './dashboard/selectionActions';

export type {
  DesignerSliceData,
  LoadDashboardOptions,
  GlobalFilterValue,
  LinkageFilterState,
} from './dashboard/types';

export const useDashboardStore = create<DashboardDesignerState>((set, get) => ({
  ...initialState,

  ...createSessionActions(set, get),
  ...createLayoutActions(set, get),
  ...createChartEditActions(set, get),
  ...createWidgetActions(set, get),
  ...createSelectionActions(set, get),
  ...createInteractionActions(set, get),
}));

// 便于测试 reset 后恢复默认布局
export { defaultLayout };
