import type { ChartType } from '../../../types/chart';
import type { DividerConfig, FilterConfig, ImageConfig, WebConfig } from '../../../types/dashboard';
import { defaultTabPanes } from '../dashboardLayout';
import type { ComponentDropPayload } from '../../../utils/dashboardLayoutUtils';
import type { GridPlacement } from '../../../utils/dashboardLayoutUtils';
import { parseFilterConfig } from '../../../utils/widgetConfig';

type WidgetActions = {
  addChart: (
    chartType: ChartType,
    datasetId: string,
    title?: string,
    configPatch?: Record<string, unknown>,
    placement?: GridPlacement,
  ) => void;
  addFilterWidget: (config: FilterConfig, placement?: GridPlacement) => void;
  addTextWidget: (config?: { content?: string }, placement?: GridPlacement) => void;
  addImageWidget: (config?: Partial<ImageConfig>, placement?: GridPlacement) => void;
  addDividerWidget: (config?: Partial<DividerConfig>, placement?: GridPlacement) => void;
  addWebWidget: (config?: Partial<WebConfig>, placement?: GridPlacement) => void;
  addTabWidget: (
    tabs: { key: string; label: string; widgetIds?: string[] }[],
    placement?: GridPlacement,
  ) => void;
};

export function handleDesignerComponentDrop(
  actions: WidgetActions,
  payload: ComponentDropPayload,
  placement: GridPlacement,
  defaultDatasetId: string,
) {
  switch (payload.kind) {
    case 'chart':
      if (!payload.chartType || !defaultDatasetId) return;
      actions.addChart(
        payload.chartType as ChartType,
        payload.datasetId ?? defaultDatasetId,
        payload.label,
        payload.configPatch,
        placement,
      );
      break;
    case 'filter':
      if (!payload.filterConfig) return;
      actions.addFilterWidget(parseFilterConfig(payload.filterConfig), placement);
      break;
    case 'text':
      actions.addTextWidget(payload.textConfig, placement);
      break;
    case 'image':
      actions.addImageWidget(undefined, placement);
      break;
    case 'divider':
      actions.addDividerWidget(undefined, placement);
      break;
    case 'web':
      actions.addWebWidget(undefined, placement);
      break;
    case 'tab':
      actions.addTabWidget(defaultTabPanes(), placement);
      break;
    default:
      break;
  }
}
