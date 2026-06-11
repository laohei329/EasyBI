import { describe, expect, it } from 'vitest';
import { IFRAME_SANDBOX, isBlockedExternalHost, sanitizeWebUrl, validateExternalUrl } from './webUrl';

describe('webUrl', () => {
  it('IFRAME_SANDBOX excludes allow-same-origin', () => {
    expect(IFRAME_SANDBOX).not.toContain('allow-same-origin');
    expect(IFRAME_SANDBOX).toContain('allow-scripts');
  });

  it('blocks javascript and data URLs', () => {
    expect(sanitizeWebUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeWebUrl('data:text/html,hi')).toBeNull();
  });

  it('blocks localhost and private IPs', () => {
    expect(validateExternalUrl('http://localhost/x', 'URL')).not.toBeNull();
    expect(validateExternalUrl('http://127.0.0.1/x', 'URL')).not.toBeNull();
    expect(validateExternalUrl('http://192.168.1.1/x', 'URL')).not.toBeNull();
    expect(isBlockedExternalHost('10.0.0.1')).toBe(true);
  });

  it('allows public https URLs', () => {
    expect(validateExternalUrl('https://example.com/a', 'URL')).toBeNull();
    expect(sanitizeWebUrl('https://example.com/a')).toBe('https://example.com/a');
  });
});
