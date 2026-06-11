import { describe, expect, it } from 'vitest';
import {
  PREVIEW_GOLDEN_RATIO,
  centerPreviewRect,
  createDefaultPreviewRect,
  defaultGoldenPreviewSize,
} from './designerPreviewWindowGeometry';

describe('designerPreviewWindowGeometry', () => {
  const viewport = { width: 1440, height: 900 };

  it('default size follows golden ratio width/height', () => {
    const size = defaultGoldenPreviewSize(viewport);
    expect(size.width / size.height).toBeCloseTo(PREVIEW_GOLDEN_RATIO, 1);
    expect(size.width).toBeLessThanOrEqual(Math.floor(viewport.width * 0.72));
    expect(size.height).toBeLessThanOrEqual(Math.floor(viewport.height * 0.78));
  });

  it('createDefaultPreviewRect centers on viewport', () => {
    const rect = createDefaultPreviewRect(viewport);
    expect(rect.x).toBe(Math.round((viewport.width - rect.width) / 2));
    expect(rect.y).toBe(Math.round((viewport.height - rect.height) / 2));
  });

  it('centerPreviewRect keeps size', () => {
    const rect = centerPreviewRect({ width: 500, height: 309 }, viewport);
    expect(rect.width).toBe(500);
    expect(rect.height).toBe(309);
    expect(rect.x).toBeGreaterThanOrEqual(8);
  });
});
