import { useShallow } from 'zustand/react/shallow';
import { useDashboardStore } from '../stores/useDashboardStore';
import type { DashboardDesignerState } from '../stores/dashboard/types';

/** 纯 selector，便于单测与 useShallow 复用。 */
export const designerLayoutSelector = (s: DashboardDesignerState) => ({
  layoutConfig: s.layoutConfig,
  charts: s.charts,
  selectedWidgetId: s.selectedWidgetId,
  selectedWidgetIds: s.selectedWidgetIds,
  layoutMode: s.layoutMode,
  snapEnabled: s.snapEnabled,
  dirty: s.dirty,
  version: s.version,
});

export const designerInteractionSelector = (s: DashboardDesignerState) => ({
  globalFilters: s.globalFilters,
  linkageFilter: s.linkageFilter,
  linkageHighlight: s.linkageHighlight,
  drillStacks: s.drillStacks,
  tabActiveKeys: s.tabActiveKeys,
  themeConfig: s.themeConfig,
});

export const designerSessionActionsSelector = (s: DashboardDesignerState) => ({
  switchDashboard: s.switchDashboard,
  loadDashboard: s.loadDashboard,
  discardSliceCache: s.discardSliceCache,
  reset: s.reset,
  markClean: s.markClean,
  setVersion: s.setVersion,
});

export const designerWidgetActionsSelector = (s: DashboardDesignerState) => ({
  applyGridLayouts: s.applyGridLayouts,
  commitGridLayouts: s.commitGridLayouts,
  selectWidget: s.selectWidget,
  selectWidgetWithModifier: s.selectWidgetWithModifier,
  openWidgetConfig: s.openWidgetConfig,
  closeWidgetConfig: s.closeWidgetConfig,
  addChart: s.addChart,
  addFilterWidget: s.addFilterWidget,
  addTextWidget: s.addTextWidget,
  addImageWidget: s.addImageWidget,
  addDividerWidget: s.addDividerWidget,
  addWebWidget: s.addWebWidget,
  addTabWidget: s.addTabWidget,
  updateTabPaneLayout: s.updateTabPaneLayout,
  commitTabPaneLayout: s.commitTabPaneLayout,
  setTabActiveKey: s.setTabActiveKey,
});

export const designerInteractionActionsSelector = (s: DashboardDesignerState) => ({
  setGlobalFilter: s.setGlobalFilter,
  setLinkageFilter: s.setLinkageFilter,
  clearLinkage: s.clearLinkage,
  setDrillStack: s.setDrillStack,
  popDrillStack: s.popDrillStack,
  clearDrillStack: s.clearDrillStack,
});

/** 设计器布局/选中态（useShallow 减少无关重渲染）。 */
export function useDesignerLayoutState() {
  return useDashboardStore(useShallow(designerLayoutSelector));
}

/** 设计器交互态：筛选、联动、下钻。 */
export function useDesignerInteractionState() {
  return useDashboardStore(useShallow(designerInteractionSelector));
}

/** 设计器 session 动作（稳定引用）。 */
export function useDesignerSessionActions() {
  return useDashboardStore(useShallow(designerSessionActionsSelector));
}

/** 设计器 widget 编辑动作。 */
export function useDesignerWidgetActions() {
  return useDashboardStore(useShallow(designerWidgetActionsSelector));
}

/** 设计器交互动作。 */
export function useDesignerInteractionActions() {
  return useDashboardStore(useShallow(designerInteractionActionsSelector));
}
