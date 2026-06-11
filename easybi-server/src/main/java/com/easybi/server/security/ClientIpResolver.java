package com.easybi.server.security;

import com.easybi.server.config.WebProperties;
import jakarta.servlet.http.HttpServletRequest;

import java.util.List;

/**
 * 解析客户端 IP（与 {@link com.easybi.server.audit.AuditRequestContextFilter} 一致）。
 * 仅当 {@code remoteAddr} 属于 {@code easybi.web.trusted-proxies} 时才信任 {@code X-Forwarded-For}。
 */
public class ClientIpResolver {

    private final List<String> trustedProxies;

    public ClientIpResolver(WebProperties webProperties) {
        List<String> configured = webProperties.trustedProxies();
        this.trustedProxies = configured != null ? List.copyOf(configured) : List.of();
    }

    public String resolve(HttpServletRequest request) {
        if (request == null) {
            return "";
        }
        String remote = TrustedProxyMatcher.normalize(request.getRemoteAddr());
        if (TrustedProxyMatcher.matches(remote, trustedProxies)) {
            String forwarded = request.getHeader("X-Forwarded-For");
            if (forwarded != null && !forwarded.isBlank()) {
                return forwarded.split(",")[0].trim();
            }
        }
        return remote;
    }
}
