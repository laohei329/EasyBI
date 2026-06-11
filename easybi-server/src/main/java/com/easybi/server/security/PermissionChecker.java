package com.easybi.server.security;

import com.easybi.common.exception.BizException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import jakarta.servlet.http.HttpServletRequest;
import java.util.List;

@Component
public class PermissionChecker {

    private static final String LIVE_PERMISSIONS_ATTR =
            LiveSessionAuthorityService.class.getName() + ".livePermissions";

    private final LiveSessionAuthorityService liveSessionAuthorityService;

    public PermissionChecker(LiveSessionAuthorityService liveSessionAuthorityService) {
        this.liveSessionAuthorityService = liveSessionAuthorityService;
    }

    public void requirePermission(String permission) {
        if (!hasPermission(permission)) {
            throw new BizException(403, "Forbidden");
        }
    }

    public void requireAnyPermission(String... permissions) {
        for (String permission : permissions) {
            if (hasPermission(permission)) {
                return;
            }
        }
        throw new BizException(403, "Forbidden");
    }

    public boolean hasPermission(String permission) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof EasyBiUserDetails details)) {
            return false;
        }
        List<String> permissions = livePermissions(details.getUserId());
        if (permissions.contains(permission)) {
            return true;
        }
        int colon = permission.indexOf(':');
        if (colon > 0 && permission.endsWith(":view")) {
            String manage = permission.substring(0, colon) + ":manage";
            return permissions.contains(manage);
        }
        return false;
    }

    /** 单次 HTTP 请求内缓存，避免重复查库；权限以 DB 为准而非 JWT/登录快照。 */
    private List<String> livePermissions(String userId) {
        ServletRequestAttributes attributes =
                (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
        if (attributes != null) {
            HttpServletRequest request = attributes.getRequest();
            Object cached = request.getAttribute(LIVE_PERMISSIONS_ATTR);
            if (cached instanceof List<?> list) {
                @SuppressWarnings("unchecked")
                List<String> permissions = (List<String>) list;
                return permissions;
            }
            List<String> live = liveSessionAuthorityService.resolveLivePermissions(userId);
            request.setAttribute(LIVE_PERMISSIONS_ATTR, live);
            return live;
        }
        return liveSessionAuthorityService.resolveLivePermissions(userId);
    }
}
