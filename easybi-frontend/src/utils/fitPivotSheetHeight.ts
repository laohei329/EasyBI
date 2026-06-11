import type { SpreadSheet } from '@antv/s2';

/** 按交叉表内容高度收缩画布，避免少量数据时出现大块空白滚动区 */
export async function fitPivotSheetHeight(
  s2: SpreadSheet,
  host: HTMLElement | null,
): Promise<void> {
  if (!host) return;
  const hostWidth = host.clientWidth;
  const hostHeight = host.clientHeight;
  if (hostWidth <= 0 || hostHeight <= 0) return;

  const facet = s2.facet as { getContentHeight?: () => number } | undefined;
  if (!facet?.getContentHeight) return;

  const contentHeight = Math.ceil(facet.getContentHeight());
  if (!Number.isFinite(contentHeight) || contentHeight <= 0) return;

  const targetWidth = hostWidth;
  const targetHeight = Math.min(contentHeight, hostHeight);

  if (targetWidth === s2.options.width && targetHeight === s2.options.height) return;

  s2.changeSheetSize(targetWidth, targetHeight);
  await s2.render(false);
}
