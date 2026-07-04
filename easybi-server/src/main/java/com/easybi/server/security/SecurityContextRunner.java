package com.easybi.server.security;

import com.easybi.common.exception.BizException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/** 在异步任务等无 HTTP 上下文场景，按 userId 恢复 SecurityContext。 */
@Component
public class SecurityContextRunner {

    private final LiveSessionAuthorityService liveSessionAuthorityService;

    public SecurityContextRunner(LiveSessionAuthorityService liveSessionAuthorityService) {
        this.liveSessionAuthorityService = liveSessionAuthorityService;
    }

    public void runAs(String userId, Runnable action) {
        EasyBiUserDetails details = loadUserDetails(userId);
        var auth = new UsernamePasswordAuthenticationToken(details, null, details.getAuthorities());
        SecurityContextHolder.getContext().setAuthentication(auth);
        try {
            action.run();
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    private EasyBiUserDetails loadUserDetails(String userId) {
        if (userId == null || userId.isBlank() || "__anonymous__".equals(userId)) {
            throw new BizException(403, "Invalid export user context");
        }
        try {
            return liveSessionAuthorityService.resolveAuthenticationDetails(userId);
        } catch (BizException e) {
            if (e.getCode() == 401) {
                throw new BizException(403, "Export user not found");
            }
            throw e;
        }
    }
}
