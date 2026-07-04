/** 黄金比例 φ，默认预览窗宽:高 = φ:1 */
export const PREVIEW_GOLDEN_RATIO = (1 + Math.sqrt(5)) / 2;

export const PREVIEW_RECT_STORAGE_KEY = 'easybi-designer-preview-rect';

export interface PreviewWindowRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

const MIN_WIDTH = 320;
const MIN_HEIGHT = 220;
const MAX_VIEWPORT_RATIO_W = 0.72;
const MAX_VIEWPORT_RATIO_H = 0.78;
const DEFAULT_VIEWPORT_RATIO_W = 0.48;

export function clampPreviewWidth(width: number, viewport: ViewportSize): number {
  const max = Math.floor(viewport.width * MAX_VIEWPORT_RATIO_W);
  return Math.min(max, Math.max(MIN_WIDTH, Math.round(width)));
}

export function clampPreviewHeight(height: number, viewport: ViewportSize): number {
  const max = Math.floor(viewport.height * MAX_VIEWPORT_RATIO_H);
  return Math.min(max, Math.max(MIN_HEIGHT, Math.round(height)));
}

/** 按屏幕与黄金比例计算默认尺寸（宽/高 = φ） */
export function defaultGoldenPreviewSize(viewport: ViewportSize): Pick<PreviewWindowRect, 'width' | 'height'> {
  let width = clampPreviewWidth(Math.floor(viewport.width * DEFAULT_VIEWPORT_RATIO_W), viewport);
  const height = clampPreviewHeight(Math.round(width / PREVIEW_GOLDEN_RATIO), viewport);
  if (height * PREVIEW_GOLDEN_RATIO > width) {
    width = clampPreviewWidth(Math.round(height * PREVIEW_GOLDEN_RATIO), viewport);
  }
  return { width, height };
}

/** 屏幕居中 */
export function centerPreviewRect(
  size: Pick<PreviewWindowRect, 'width' | 'height'>,
  viewport: ViewportSize,
): PreviewWindowRect {
  const width = size.width;
  const height = size.height;
  const x = Math.max(8, Math.round((viewport.width - width) / 2));
  const y = Math.max(8, Math.round((viewport.height - height) / 2));
  return { x, y, width, height };
}

export function createDefaultPreviewRect(viewport: ViewportSize): PreviewWindowRect {
  return centerPreviewRect(defaultGoldenPreviewSize(viewport), viewport);
}

export function clampPreviewRect(rect: PreviewWindowRect, viewport: ViewportSize): PreviewWindowRect {
  const width = clampPreviewWidth(rect.width, viewport);
  const height = clampPreviewHeight(rect.height, viewport);
  const maxX = Math.max(8, viewport.width - width - 8);
  const maxY = Math.max(8, viewport.height - height - 8);
  const x = Math.min(maxX, Math.max(8, Math.round(rect.x)));
  const y = Math.min(maxY, Math.max(8, Math.round(rect.y)));
  return { x, y, width, height };
}

export function readStoredPreviewRect(viewport: ViewportSize): PreviewWindowRect | null {
  try {
    const raw = localStorage.getItem(PREVIEW_RECT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PreviewWindowRect>;
    if (
      typeof parsed.x !== 'number' ||
      typeof parsed.y !== 'number' ||
      typeof parsed.width !== 'number' ||
      typeof parsed.height !== 'number'
    ) {
      return null;
    }
    return clampPreviewRect(
      {
        x: parsed.x,
        y: parsed.y,
        width: parsed.width,
        height: parsed.height,
      },
      viewport,
    );
  } catch {
    return null;
  }
}

export function storePreviewRect(rect: PreviewWindowRect): void {
  localStorage.setItem(PREVIEW_RECT_STORAGE_KEY, JSON.stringify(rect));
}

export function readViewportSize(): ViewportSize {
  if (typeof window === 'undefined') {
    return { width: 1280, height: 720 };
  }
  return { width: window.innerWidth, height: window.innerHeight };
}
