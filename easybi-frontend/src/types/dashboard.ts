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
  /** 该页签下展示的 layout widget id 列表（旧模型：引用根画布组件） */
  widgetIds?: string[];
  /** Tab 子画布：页签内独立网格布局（新模型，与 widgetIds 二选一） */
  widgets?: DashboardWidget[];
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

/** 自由布局像素矩形（帆软自由模式） */
export interface WidgetFreeRect {
  left: number;
  top: number;
  width: number;
  height: number;
  zIndex?: number;
  /** 锁定宽高比（缩放时保持 width/height） */
  lockAspectRatio?: boolean;
  aspectRatio?: number;
}

export type DashboardPositionMode = 'grid' | 'free';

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
  /** 自由模式像素定位；缺省时由 x/y/w/h 换算 */
  free?: WidgetFreeRect;
  config?: DashboardWidgetConfig;
  linkageInput?: LinkageRule[];
  linkageOutput?: LinkageRule[];
  /** 自由布局组件分组 id，同组联动移动 */
  groupId?: string;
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
  /** 栅格 / 自由（像素）布局；缺省 grid */
  positionMode?: DashboardPositionMode;
  grid: {
    cols: number;
    rowHeight: number;
    compactType?: 'vertical' | 'horizontal' | null;
    margin?: [number, number];
    /** 设计器：显示栅格参考线 */
    showGridLines?: boolean;
    /** 保存时记录的设计画布宽度（px）；无 rowHeightRatio 时查看器按此宽度渲染 */
    designWidth?: number;
    /**
     * 行高与列宽之比（rowHeightPx / colWidthPx），保存时写入。
     * 查看/预览时按容器宽度等比缩放行高，使 w×h 栅格在不同屏宽下保持视觉比例。
     */
    rowHeightRatio?: number;
    /** 自由模式拖拽步进（px），默认 5；按住 Ctrl/Cmd 为 1px */
    moveUnit?: number;
    /** 自由模式垂直对齐参考高度（设计视口 px），底对齐/垂直居中以此为准 */
    designHeight?: number;
  };
  background?: string;
  widgets: DashboardWidget[];
  /** 移动端独立布局（可选） */
  mobile?: {
    widgets: DashboardWidget[];
    grid?: Partial<DashboardLayout['grid']>;
  };
}

export interface ChartItem {
  id: string;
  widgetId: string;
  /** 公开 metadata 响应可能不含 datasetId */
  datasetId?: string;
  chartType: string;
  title?: string;
  config: ChartConfig;
}

export interface DashboardDetail {
  id: string;
  name: string;
  description?: string;
  version: number;
  published?: boolean;
  /** 公开访问是否需登录 */
  publishRequireAuth?: boolean;
  publishToken?: string | null;
  layoutConfig: DashboardLayout;
  themeConfig?: DashboardThemeConfig;
  charts: ChartItem[];
  /** 当前用户是否可编辑（设计/保存），由后端 ACL 判定 */
  canEdit?: boolean;
  /** @deprecated 使用 canEdit；兼容旧 API 响应 */
  canManage?: boolean;
  /** 当前用户是否可管理该资源（manage ACL：发布/删除/授权/回滚等） */
  canResourceManage?: boolean;
}

export interface DashboardSummary {
  id: string;
  name: string;
  description?: string;
  version: number;
  published?: boolean;
  publishRequireAuth?: boolean;
  /** 当前用户是否可编辑（设计/保存） */
  canEdit?: boolean;
  /** @deprecated 使用 canEdit */
  canManage?: boolean;
  /** 当前用户是否可管理该资源（manage ACL：发布/删除/授权等） */
  canResourceManage?: boolean;
}

export interface DashboardTrashSummary {
  id: string;
  name: string;
  description?: string;
  version: number;
  deletedAt: string;
  /** 当前用户是否可恢复/彻底删除（资源 manage ACL） */
  canResourceManage?: boolean;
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

export interface PublishReadiness {
  issues: string[];
}

export interface DashboardCreateRequest {
  name: string;
  description?: string;
}

export interface DashboardSaveRequest {
  version: number;
  name: string;
  description?: string;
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
