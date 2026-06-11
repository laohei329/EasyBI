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
});
