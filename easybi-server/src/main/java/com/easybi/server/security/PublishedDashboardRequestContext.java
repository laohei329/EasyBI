package com.easybi.server.security;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * 当前 HTTP 请求是否经有效 publishToken 进入公开链路的请求级标记。
 * 持有 token 的已登录用户可访问该仪表盘及其引用数据集（仍受 deny ACL 约束）。
 * <p>并行查询 / WebSocket 订阅等无 Request 上下文场景使用 {@link #bindThread(String)}。
 */
public final class PublishedDashboardRequestContext {

    public static final String REQUEST_ATTR =
            PublishedDashboardRequestContext.class.getName() + ".dashboardId";

    private static final ThreadLocal<String> THREAD_DASHBOARD_ID = new ThreadLocal<>();

    private PublishedDashboardRequestContext() {
    }

    public static void bind(HttpServletRequest request, String dashboardId) {
        if (request == null || dashboardId == null || dashboardId.isBlank()) {
            return;
        }
        request.setAttribute(REQUEST_ATTR, dashboardId.trim());
    }

    public static void bindThread(String dashboardId) {
        if (dashboardId == null || dashboardId.isBlank()) {
            return;
        }
        THREAD_DASHBOARD_ID.set(dashboardId.trim());
    }

    public static void clearThread() {
        THREAD_DASHBOARD_ID.remove();
    }

    public static String currentDashboardId() {
        String fromThread = THREAD_DASHBOARD_ID.get();
        if (fromThread != null && !fromThread.isBlank()) {
            return fromThread;
        }
        ServletRequestAttributes attributes =
                (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
        if (attributes == null) {
            return null;
        }
        Object value = attributes.getRequest().getAttribute(REQUEST_ATTR);
        return value instanceof String id && !id.isBlank() ? id : null;
    }

    public static boolean isActiveFor(String dashboardId) {
        if (dashboardId == null || dashboardId.isBlank()) {
            return false;
        }
        String current = currentDashboardId();
        return current != null && current.equals(dashboardId);
    }
}
