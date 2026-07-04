import type {
  DashboardWidget,
  DashboardWidgetConfig,
  DividerConfig,
  FilterConfig,
  ImageConfig,
  TabConfig,
  TextConfig,
  WebConfig,
} from '../types/dashboard';

function asRecord(config: DashboardWidgetConfig | undefined): Record<string, unknown> {
  return (config ?? {}) as Record<string, unknown>;
}

export function parseTextConfig(config: DashboardWidgetConfig | undefined): TextConfig {
  const c = asRecord(config);
  return {
    content: typeof c.content === 'string' ? c.content : '',
    fontSize: typeof c.fontSize === 'number' ? c.fontSize : undefined,
    align: c.align === 'left' || c.align === 'center' || c.align === 'right' ? c.align : undefined,
  };
}

export function parseImageConfig(config: DashboardWidgetConfig | undefined): ImageConfig {
  const c = asRecord(config);
  return {
    url: typeof c.url === 'string' ? c.url : '',
    alt: typeof c.alt === 'string' ? c.alt : undefined,
    objectFit:
      c.objectFit === 'contain' || c.objectFit === 'cover' || c.objectFit === 'fill'
        ? c.objectFit
        : undefined,
  };
}

export function parseDividerConfig(config: DashboardWidgetConfig | undefined): DividerConfig {
  const c = asRecord(config);
  return {
    orientation:
      c.orientation === 'horizontal' || c.orientation === 'vertical' ? c.orientation : undefined,
    color: typeof c.color === 'string' ? c.color : undefined,
    thickness: typeof c.thickness === 'number' ? c.thickness : undefined,
  };
}

export function parseWebConfig(config: DashboardWidgetConfig | undefined): WebConfig {
  const c = asRecord(config);
  return {
    url: typeof c.url === 'string' ? c.url : '',
    title: typeof c.title === 'string' ? c.title : undefined,
  };
}

export function parseTabConfig(config: DashboardWidgetConfig | undefined): TabConfig {
  const c = asRecord(config);
  const tabs = Array.isArray(c.tabs) ? c.tabs : [];
  return { tabs: tabs as TabConfig['tabs'] };
}

export function parseFilterConfig(config: DashboardWidgetConfig | undefined): FilterConfig {
  const c = asRecord(config);
  return {
    fieldName: typeof c.fieldName === 'string' ? c.fieldName : '',
    datasetId: typeof c.datasetId === 'string' ? c.datasetId : undefined,
    treeParentField: typeof c.treeParentField === 'string' ? c.treeParentField : undefined,
    paramName: typeof c.paramName === 'string' ? c.paramName : undefined,
    label: typeof c.label === 'string' ? c.label : undefined,
    filterType:
      c.filterType === 'select'
      || c.filterType === 'dateRange'
      || c.filterType === 'tree'
      || c.filterType === 'input'
      || c.filterType === 'button'
      || c.filterType === 'range'
        ? c.filterType
        : undefined,
    rangeVariant: c.rangeVariant === 'input' || c.rangeVariant === 'slider' ? c.rangeVariant : undefined,
    rangeMin: typeof c.rangeMin === 'number' ? c.rangeMin : undefined,
    rangeMax: typeof c.rangeMax === 'number' ? c.rangeMax : undefined,
    rangeStep: typeof c.rangeStep === 'number' ? c.rangeStep : undefined,
    targetChartIds: Array.isArray(c.targetChartIds)
      ? c.targetChartIds.filter((id): id is string => typeof id === 'string')
      : undefined,
    cascadeFrom:
      c.cascadeFrom && typeof c.cascadeFrom === 'object'
        ? (c.cascadeFrom as FilterConfig['cascadeFrom'])
        : undefined,
  };
}

export function parseWidgetConfig(widget: DashboardWidget): DashboardWidgetConfig {
  switch (widget.type) {
    case 'text':
      return parseTextConfig(widget.config);
    case 'image':
      return parseImageConfig(widget.config);
    case 'divider':
      return parseDividerConfig(widget.config);
    case 'web':
      return parseWebConfig(widget.config);
    case 'tab':
      return parseTabConfig(widget.config);
    case 'filter':
      return parseFilterConfig(widget.config);
    default:
      return widget.config ?? {};
  }
}
