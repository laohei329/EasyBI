import type { ChartConfig } from './chart';

export interface TreeFilterNode {
  value: string;
  title: string;
  children?: TreeFilterNode[];
}

/** 组件联动规则（持久化在 layout widget 上，与 architecture LinkageRule 一致） */
export interface LinkageRule {
  sourceWidgetId: string;
  sourceFieldId: string;
  targetWidgetId: string;
  targetFieldId: string;
}

export interface FilterCascadeConfig {
  /** 上级筛选器 widget id */
  widgetId: string;
  /** 本数据集用于关联上级的字段；默认与上级 fieldName 相同 */
  linkFieldName?: string;
}

export interface FilterConfig {
  fieldName: string;
  /** 选项数据来源数据集 */
  datasetId?: string;
  /** 树形筛选父级分组字段（可选，与 fieldName 同数据集） */
  treeParentField?: string;
  /** 级联：选项受上级筛选器当前值约束（帆软筛选依赖） */
  cascadeFrom?: FilterCascadeConfig;
  /** URL 查询参数名（跳转带参），默认与 fieldName 相同 */
  paramName?: string;
  label?: string;
  filterType?: 'select' | 'dateRange' | 'tree' | 'input' | 'button' | 'range';
  /** range 筛选展示方式：input=双输入框，slider=滑块 */
  rangeVariant?: 'input' | 'slider';
  /** 数值区间：最小值（可选，默认 0） */
  rangeMin?: number;
  /** 数值区间：最大值 */
  rangeMax?: number;
  rangeStep?: number;
  /** 为空表示作用于仪表盘内全部图表（帆软「影响范围」） */
  targetChartIds?: string[];
}

export interface TabPaneConfig {
  key: string;
  label: string;
  /** 该页签下展示的 layout widget id 列表 */
  widgetIds: string[];
}

export interface TabConfig {
  tabs: TabPaneConfig[];
}

export interface TextConfig {
  content: string;
  fontSize?: number;
  align?: 'left' | 'center' | 'right';
}

export interface ImageConfig {
  url: string;
  alt?: string;
  objectFit?: 'contain' | 'cover' | 'fill';
}

export interface DividerConfig {
  orientation?: 'horizontal' | 'vertical';
  color?: string;
  thickness?: number;
}

/** Web/iframe 嵌入（帆软 Web 组件） */
export interface WebConfig {
  url: string;
  title?: string;
}

/** 非图表组件 config 联合类型（图表 config 在 ChartItem 上） */
export type DashboardWidgetConfig =
  | FilterConfig
  | TabConfig
  | TextConfig
  | ImageConfig
  | DividerConfig
  | WebConfig
  | Record<string, unknown>;

export interface DashboardWidget {
  id: string;
  type: 'chart' | 'filter' | 'text' | string;
  refId?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  minW?: number;
  minH?: number;
  config?: DashboardWidgetConfig;
  linkageInput?: LinkageRule[];
  linkageOutput?: LinkageRule[];
}

/** 仪表盘主题（持久化 bi_dashboard.theme_config） */
export interface DashboardThemeConfig {
  primaryColor?: string;
  /** 设计器/查看器外围画布背景 */
  canvasBackground?: string;
  /** 图表卡片背景，留空为 antd 默认 */
  cardBackground?: string;
}

export interface DashboardLayout {
  grid: {
    cols: number;
    rowHeight: number;
    compactType?: 'vertical' | 'horizontal' | null;
    margin?: [number, number];
  };
  background?: string;
  widgets: DashboardWidget[];
}

export interface ChartItem {
  id: string;
  widgetId: string;
  datasetId: string;
  chartType: string;
  title?: string;
  config: ChartConfig;
}

export interface DashboardDetail {
  id: string;
  name: string;
  description?: string;
  categoryId?: string | null;
  version: number;
  published?: boolean;
  /** 公开访问是否需登录 */
  publishRequireAuth?: boolean;
  publishToken?: string | null;
  layoutConfig: DashboardLayout;
  themeConfig?: DashboardThemeConfig;
  charts: ChartItem[];
}

export interface DashboardSummary {
  id: string;
  name: string;
  description?: string;
  categoryId?: string | null;
  version: number;
  published?: boolean;
  publishRequireAuth?: boolean;
}

export interface DashboardTrashSummary {
  id: string;
  name: string;
  description?: string;
  version: number;
  deletedAt: string;
}

export interface PublishRequest {
  /** 公开链接有效天数，省略表示永不过期 */
  expiresInDays?: number;
  /** true=需登录访问公开链接；false=匿名只读（图表数据集须 publishSafe） */
  requireAuth?: boolean;
}

export interface PublishResponse {
  dashboardId: string;
  publishToken: string;
  publishUrl: string;
  version: number;
  publishTokenExpiresAt?: string | null;
}

export interface DashboardCreateRequest {
  name: string;
  description?: string;
  categoryId?: string | null;
}

export interface DashboardSaveRequest {
  version: number;
  name: string;
  description?: string;
  categoryId?: string | null;
  layoutConfig: DashboardLayout;
  themeConfig?: DashboardThemeConfig;
  charts: ChartItem[];
}

export interface DashboardLayoutPatchRequest {
  version: number;
  layoutConfig: DashboardLayout;
}

export interface VersionResponse {
  id: string;
  version: number;
}

export interface DashboardVersionSummary {
  id: string;
  version: number;
  createdBy?: string | null;
  createdAt?: string;
}
