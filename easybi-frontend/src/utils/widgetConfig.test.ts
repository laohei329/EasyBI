import { describe, expect, it, vi } from 'vitest';
import { parseTextConfig, parseWebConfig } from './widgetConfig';

describe('widgetConfig', () => {
  it('parseTextConfig coerces unknown shapes', () => {
    expect(parseTextConfig({ content: 'hello', fontSize: 16 })).toEqual({
      content: 'hello',
      fontSize: 16,
      align: undefined,
    });
    expect(parseTextConfig(undefined)).toEqual({ content: '', align: undefined, fontSize: undefined });
  });

  it('parseWebConfig defaults url to empty string', () => {
    expect(parseWebConfig({ title: 'x' })).toEqual({ url: '', title: 'x' });
  });
});
