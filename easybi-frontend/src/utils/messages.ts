/** 后端英文错误消息 → 中文（轻量 i18n，后续可换 react-i18next） */
const API_MESSAGE_ZH: Record<string, string> = {
  'Invalid username or password': '用户名或密码错误',
  'Internal server error': '服务器内部错误',
  'Unauthorized': '未登录或登录已过期',
  'Forbidden': '无权限执行此操作',
  'Access denied by resource ACL': '资源访问被拒绝（无 ACL 授权或已被 deny）',
  'Forbidden: dataset access denied by resource ACL': '数据集访问被拒绝（无 ACL 授权）',
  'Forbidden: data source access denied by resource ACL': '数据源访问被拒绝（无 ACL 授权）',
  'Forbidden: dataset access required': '需要数据集访问权限',
  'Forbidden: data source access required': '需要数据源访问权限',
  'This dashboard requires authentication': '此仪表盘需登录后访问',
  'Dashboard is not published': '仪表盘未发布',
  'Authentication required for this published dashboard': '访问此已发布仪表盘需登录',
  'Password change required before accessing this resource': '请先修改演示初始密码',
  'Chart not found': '图表不存在',
  'datasetId does not match chart': '数据集与图表不匹配',
  'Dashboard not found': '仪表盘不存在',
  'Dataset not found': '数据集不存在',
  'Request failed': '请求失败',
  'Chart query failed': '图表查询失败',
  'Query execution failed': '查询执行失败',
  'Chart requires dimensions and measures': '图表需要配置维度和度量',
  'Chart requires at least one dimension': '图表需要至少 1 个维度字段',
  'Chart config is required': '图表配置不能为空',
};

const CHART_TYPE_ZH: Record<string, string> = {
  bar: '柱状图',
  line: '折线图',
  area: '面积图',
  pie: '饼图',
  scatter: '散点图',
  radar: '雷达图',
  funnel: '漏斗图',
  combo: '组合图',
  kpi: '指标卡',
  gauge: '仪表盘',
  progress: '进度条',
  table: '表格',
  pivot: '透视表',
  map: '地图',
  heatmap: '热力图',
  wordcloud: '词云',
};

function chartTypeLabel(type: string): string {
  return CHART_TYPE_ZH[type] ?? type;
}

/** 图表查询 / ChartTypeRequirements 等后端校验文案 */
const CHART_QUERY_PATTERNS: Array<{ pattern: RegExp; render: (m: RegExpMatchArray) => string }> = [
  {
    pattern: /^(\w+) requires dimension$/,
    render: (m) => `${chartTypeLabel(m[1])}需要至少 1 个维度字段`,
  },
  {
    pattern: /^(\w+) requires measure$/,
    render: (m) => `${chartTypeLabel(m[1])}需要至少 1 个度量字段`,
  },
  {
    pattern: /^(\w+) requires at least one measure$/,
    render: (m) => `${chartTypeLabel(m[1])}需要至少 1 个度量字段`,
  },
  {
    pattern: /^(\w+) supports one measure$/,
    render: (m) => `${chartTypeLabel(m[1])}仅支持 1 个度量字段`,
  },
  {
    pattern: /^(\w+) supports one dimension$/,
    render: (m) => `${chartTypeLabel(m[1])}仅支持 1 个维度字段`,
  },
  {
    pattern: /^(\w+) supports at most one series dimension$/,
    render: (m) => `${chartTypeLabel(m[1])}系列维度最多 1 个`,
  },
  {
    pattern: /^Combo requires dimension$/,
    render: () => '组合图需要至少 1 个维度字段',
  },
  {
    pattern: /^Combo requires at least two measures$/,
    render: () => '组合图需要至少 2 个度量字段',
  },
  {
    pattern: /^Pivot requires row dimension$/,
    render: () => '透视表需要行维度',
  },
  {
    pattern: /^Pivot requires column dimension$/,
    render: () => '透视表需要列维度',
  },
  {
    pattern: /^Heatmap requires X dimension$/,
    render: () => '热力图需要 X 轴维度',
  },
  {
    pattern: /^Heatmap requires Y dimension \(series slot\)$/,
    render: () => '热力图需要 Y 轴维度（系列槽位）',
  },
];

export function translateChartQueryError(message: string | undefined | null): string {
  if (!message?.trim()) return '图表查询失败';
  const exact = translateApiMessage(message);
  if (exact !== message) return exact;
  for (const { pattern, render } of CHART_QUERY_PATTERNS) {
    const match = message.match(pattern);
    if (match) return render(match);
  }
  return message;
}

export function translateApiMessage(message: string | undefined): string {
  if (!message?.trim()) return '请求失败';
  if (API_MESSAGE_ZH[message]) return API_MESSAGE_ZH[message];
  for (const { pattern, render } of CHART_QUERY_PATTERNS) {
    const match = message.match(pattern);
    if (match) return render(match);
  }
  return message;
}
