/** 登录后安全重定向：仅允许应用内单段路径，防开放重定向。 */
export function safeRedirectPath(pathname: string | undefined | null, fallback = '/dashboards'): string {
  if (!pathname || typeof pathname !== 'string') {
    return fallback;
  }
  const p = pathname.trim();
  if (!p.startsWith('/') || p.startsWith('//') || p.includes('://') || p.includes('\\')) {
    return fallback;
  }
  return p;
}
