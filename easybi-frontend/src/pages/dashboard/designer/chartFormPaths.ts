/** 设计器图表 Form 字段路径 */
export function chartFieldName(listIndex: number, ...rest: (string | number)[]) {
  return ['charts', listIndex, ...rest];
}

export function chartConfigPath(listIndex: number, ...rest: (string | number)[]) {
  return chartFieldName(listIndex, 'config', ...rest);
}
