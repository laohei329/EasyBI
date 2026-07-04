/** CSRF cookie 引导：变更类请求在缺少 XSRF-TOKEN 时先 GET /auth/session。 */

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** 与 SecurityConfig CSRF ignoringRequestMatchers 对齐（无需 token 的路径）。 */
export function isCsrfExemptUrl(url?: string): boolean {
  if (!url) return false;
  return (
    url.includes('/auth/login')
    || url.includes('/auth/refresh')
    || url.includes('/auth/change-password')
    || url.includes('/public/')
    || url.includes('/actuator/')
  );
}

export function isMutatingMethod(method?: string): boolean {
  return !!method && MUTATING.has(method.toUpperCase());
}

let bootstrapPromise: Promise<boolean> | null = null;

/**
 * 若 cookie 中尚无 CSRF token，则请求 session 端点以触发 Spring 下发 XSRF-TOKEN。
 * @returns 引导后是否读到 token
 */
export async function ensureCsrfToken(
  readToken: () => string | null,
  fetchSession: () => Promise<unknown>,
): Promise<boolean> {
  if (readToken()) return true;
  if (!bootstrapPromise) {
    bootstrapPromise = fetchSession()
      .then(() => !!readToken())
      .catch(() => false)
      .finally(() => {
        bootstrapPromise = null;
      });
  }
  return bootstrapPromise;
}
