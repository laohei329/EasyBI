import { describe, expect, it } from 'vitest';
import { translateApiMessage, translateChartQueryError } from './messages';

describe('translateChartQueryError', () => {
  it('映射 scatter 维度错误', () => {
    expect(translateChartQueryError('scatter requires dimension')).toBe('散点图需要至少 1 个维度字段');
  });

  it('映射 scatter 度量错误', () => {
    expect(translateChartQueryError('scatter requires measure')).toBe('散点图需要至少 1 个度量字段');
  });

  it('映射通用图表错误', () => {
    expect(translateChartQueryError('Chart requires dimensions and measures')).toBe('图表需要配置维度和度量');
  });

  it('未知文案原样返回', () => {
    expect(translateChartQueryError('Something else')).toBe('Something else');
  });
});

describe('translateApiMessage', () => {
  it('映射固定 API 文案', () => {
    expect(translateApiMessage('Chart not found')).toBe('图表不存在');
  });

  it('映射 ACL 与公开仪表盘文案', () => {
    expect(translateApiMessage('Access denied by resource ACL')).toBe('资源访问被拒绝（无 ACL 授权或已被 deny）');
    expect(translateApiMessage('This dashboard requires authentication')).toBe('此仪表盘需登录后访问');
    expect(translateApiMessage('datasetId does not match chart')).toBe('数据集与图表不匹配');
  });
});
