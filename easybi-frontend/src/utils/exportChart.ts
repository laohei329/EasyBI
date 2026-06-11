/**
 * 导出设计器预览区图表为 PNG（Phase 2 W4，仅 ECharts canvas）。
 */
export function exportChartAsPng(chartId: string, filename: string) {
  const root = document.querySelector(`[data-chart-export="${chartId}"]`);
  const canvas = root?.querySelector('canvas') as HTMLCanvasElement | null;
  if (!canvas) {
    window.alert('当前图表类型暂不支持 PNG 导出（仅 ECharts 类图表）');
    return;
  }
  const link = document.createElement('a');
  link.download = `${filename}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
