/**
 * @vitest-environment jsdom
 */
import { describe, expect, it, vi } from 'vitest';
import { executeJump } from './jumpNavigation';

describe('jumpNavigation', () => {
  it('blocks javascript URL in new tab', () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const navigate = vi.fn();
    executeJump(
      { enabled: true, type: 'url', url: 'javascript:alert(1)', openInNewTab: true },
      'region',
      '华东',
      navigate,
    );
    expect(openSpy).not.toHaveBeenCalled();
    openSpy.mockRestore();
  });

  it('allows https URL in new tab', () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const navigate = vi.fn();
    executeJump(
      { enabled: true, type: 'url', url: 'https://example.com?q={value}', openInNewTab: true },
      'region',
      '华东',
      navigate,
    );
    expect(openSpy).toHaveBeenCalledWith(
      'https://example.com/?q=%E5%8D%8E%E4%B8%9C',
      '_blank',
      'noopener,noreferrer',
    );
    openSpy.mockRestore();
  });
});
