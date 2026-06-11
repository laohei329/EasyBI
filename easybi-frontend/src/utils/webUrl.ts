/**
 * 外链 URL 安全校验（与后端 UrlSecurityValidator 对齐：仅 http(s)，阻断 localhost/内网）。
 */

/** iframe sandbox：不含 allow-same-origin，避免同源脚本逃逸 sandbox */
export const IFRAME_SANDBOX =
  'allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox';

function isPrivateOrLoopbackIpv4(octets: number[]): boolean {
  if (octets.length !== 4) return false;
  const [a, b] = octets;
  if (a === 127) return true;
  if (a === 10) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 169 && b === 254) return true;
  if (a === 0) return true;
  return false;
}

function parseIpv4(host: string): number[] | null {
  const parts = host.split('.');
  if (parts.length !== 4) return null;
  const octets: number[] = [];
  for (const p of parts) {
    if (!/^\d+$/.test(p)) return null;
    const n = Number(p);
    if (n < 0 || n > 255) return null;
    octets.push(n);
  }
  return octets;
}

/** 阻断 localhost、链路本地与常见内网 IPv4（不做 DNS 解析） */
export function isBlockedExternalHost(host: string): boolean {
  const normalized = host.trim().toLowerCase();
  if (!normalized) return true;
  if (normalized === 'localhost' || normalized.endsWith('.localhost')) return true;
  if (normalized === '0.0.0.0' || normalized === '::' || normalized === '::1') return true;

  const ipv4 = parseIpv4(normalized);
  if (ipv4) return isPrivateOrLoopbackIpv4(ipv4);

  if (normalized.startsWith('fe80:') || normalized.startsWith('fc') || normalized.startsWith('fd')) {
    return true;
  }
  return false;
}

/** 校验外链；通过返回 null，失败返回用户可读错误信息 */
export function validateExternalUrl(raw: string | undefined, fieldLabel: string): string | null {
  const url = (raw ?? '').trim();
  if (!url) return `${fieldLabel}不能为空`;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return `${fieldLabel}格式无效`;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return `${fieldLabel}须为 http 或 https 链接`;
  }
  if (isBlockedExternalHost(parsed.hostname)) {
    return `${fieldLabel}不能指向 localhost 或内网地址`;
  }
  return null;
}

/** 运行时渲染用：仅返回通过校验的 URL，否则 null */
export function sanitizeWebUrl(raw: string | undefined): string | null {
  const url = (raw ?? '').trim();
  if (!url) return null;
  if (validateExternalUrl(url, 'URL')) return null;
  try {
    return new URL(url).toString();
  } catch {
    return null;
  }
}
