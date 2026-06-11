package com.easybi.server.validation.security;

import com.easybi.common.exception.BizException;

import java.net.InetAddress;
import java.net.UnknownHostException;

/** 数据源 JDBC host 安全校验（防 SSRF）。 */
public final class DataSourceHostValidator {

    private DataSourceHostValidator() {
    }

    public static void validateHost(String host, String fieldLabel) {
        validateHost(host, fieldLabel, false);
    }

    /** @param allowLocalhost 本地 dev 演示库（localhost/127.0.0.1）可放行 */
    public static void validateHost(String host, String fieldLabel, boolean allowLocalhost) {
        if (host == null || host.isBlank()) {
            throw new BizException(400, fieldLabel + " is required");
        }
        String normalized = host.trim().toLowerCase();
        if (allowLocalhost && isLocalhostLiteral(normalized)) {
            return;
        }
        if (isBlockedHost(normalized)) {
            throw new BizException(400, fieldLabel + " must not target internal or local addresses");
        }
    }

    private static boolean isLocalhostLiteral(String host) {
        return "localhost".equals(host) || "127.0.0.1".equals(host) || "::1".equals(host);
    }

    private static boolean isBlockedHost(String host) {
        if ("localhost".equals(host) || host.endsWith(".localhost")) {
            return true;
        }
        if ("0.0.0.0".equals(host) || "::".equals(host) || "::1".equals(host)) {
            return true;
        }
        try {
            InetAddress[] addresses = InetAddress.getAllByName(host);
            for (InetAddress addr : addresses) {
                if (addr.isAnyLocalAddress()
                        || addr.isLoopbackAddress()
                        || addr.isLinkLocalAddress()
                        || addr.isSiteLocalAddress()) {
                    return true;
                }
            }
        } catch (UnknownHostException e) {
            return true;
        }
        return false;
    }
}
