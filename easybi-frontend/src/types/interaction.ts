/** 下钻层级：仅存字段名；展示名由图表槽位/数据集元数据在运行时解析 */
export interface DrillLevelConfig {
  field_name: string;
  /** @deprecated 历史数据兼容，新配置不再写入 */
  display_name?: string;
}

export interface DrillConfig {
  enabled?: boolean;
  /** 下钻路径，如 region → product → order_date */
  levels?: DrillLevelConfig[];
}

export interface JumpParamMapping {
  /** 点击维度字段 */
  field: string;
  /** URL 查询参数名 */
  param: string;
}

export interface JumpConfig {
  enabled?: boolean;
  /** 跳转到其他仪表盘 */
  type?: 'dashboard' | 'url';
  targetDashboardId?: string;
  /** 外链，支持 {value} 与 {fieldName} 占位 */
  url?: string;
  params?: JumpParamMapping[];
  openInNewTab?: boolean;
}

/** 单图下钻栈的一项 */
export interface DrillStackEntry {
  fieldName: string;
  value: string;
  label?: string;
}
