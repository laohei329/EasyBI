package com.easybi.server.security;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.util.List;

/** 单次 HTTP 请求内缓存实时权限，供 JWT 过滤器与 {@link PermissionChecker} 共享。 */
public final class RequestAuthorityCache {

    public static final String LIVE_PERMISSIONS_ATTR =
            LiveSessionAuthorityService.class.getName() + ".livePermissions";

    private RequestAuthorityCache() {
    }

    public static void cachePermissions(HttpServletRequest request, List<String> permissions) {
        if (request != null && permissions != null) {
            request.setAttribute(LIVE_PERMISSIONS_ATTR, List.copyOf(permissions));
        }
    }

    public static void cachePermissions(List<String> permissions) {
        HttpServletRequest request = currentRequest();
        if (request != null) {
            cachePermissions(request, permissions);
        }
    }

    @SuppressWarnings("unchecked")
    public static List<String> getCachedPermissions() {
        HttpServletRequest request = currentRequest();
        if (request == null) {
            return null;
        }
        Object cached = request.getAttribute(LIVE_PERMISSIONS_ATTR);
        if (cached instanceof List<?> list) {
            return (List<String>) list;
        }
        return null;
    }

    private static HttpServletRequest currentRequest() {
        var attributes = RequestContextHolder.getRequestAttributes();
        if (attributes instanceof ServletRequestAttributes servletAttributes) {
            return servletAttributes.getRequest();
        }
        return null;
    }
}
