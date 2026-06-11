import type { EChartsOption } from 'echarts';
import type { ComponentType } from 'react';
import type { ChartConfigFor, ChartConfig, ChartQueryResult, ChartType } from '../../types/chart';
import type { ChartItem } from '../../types/dashboard';
import type { DrillStackEntry } from '../../types/interaction';

export interface ChartViewProps {
  chart: ChartItem;
  data?: ChartQueryResult;
  /** 批量查询进行中且无缓存数据时为 true；为 false 且无 data 时展示空态而非 loading */
  queryPending?: boolean;
  /** 当前下钻栈（表格点击下钻维度用） */
  drillStack?: DrillStackEntry[];
  /** 点击维度扇区/柱条（帆软联动源） */
  onSliceClick?: (fieldName: string, value: string) => void;
  /** 嵌入仪表盘网格：外层 Card 已含标题，内层不再重复 */
  embedded?: boolean;
  /** embedded 时在组件内显示标题（设计器右侧预览） */
  showInlineTitle?: boolean;
  /** 是否显示右上角查询耗时/缓存角标（设计器 true，预览/发布 false） */
  showQueryMeta?: boolean;
  /** 设计器画布内可编辑时为 true（指标卡标题行拖拽等） */
  editable?: boolean;
}

/** 编辑表单元数据：由插件声明维度/度量/样式/交互是否展示。 */
export interface ChartEditorMeta {
  showDimensions: boolean;
  showMeasures: boolean;
  showRows?: boolean;
  showColumns?: boolean;
  /** 图例、系列配色等 ECharts 样式（指标卡/明细表等应关闭） */
  showChartStyle?: boolean;
  /** 下钻与点击跳转 */
  showInteraction?: boolean;
  /** 作为联动源配置出边 */
  showLinkage?: boolean;
  /** 系列/图例维度槽位（帆软：颜色/图例分组，可选第二维度） */
  showSeries?: boolean;
}

/**
 * 图表插件：查看渲染 + 默认配置 + 编辑元数据，新增类型只需注册一个 plugin。
 */
export interface ChartPlugin<T extends ChartType = ChartType> {
  type: T;
  label: string;
  editor: ChartEditorMeta;
  defaultConfig(): ChartConfigFor<T>;
  View: ComponentType<ChartViewProps>;
  /** ECharts 类插件实现；table/kpi 可省略。 */
  buildOption?: (config: ChartConfig, data: ChartQueryResult) => EChartsOption;
}
