package com.easybi.server.validation.security;

import com.easybi.common.exception.BizException;

import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;
import java.util.Set;
import java.util.regex.Pattern;

/** 布局组件外链 URL 安全校验（防 SSRF）。 */
public final class UrlSecurityValidator {

    private static final Set<String> ALLOWED_SCHEMES = Set.of("http", "https");
    private static final Pattern HEX_COLOR = Pattern.compile("^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$");

    private UrlSecurityValidator() {
    }

    public static void validateExternalUrl(String url, String fieldLabel) {
        if (url == null || url.isBlank()) {
            throw new BizException(400, fieldLabel + " is required");
        }
        URI uri;
        try {
            uri = URI.create(url.trim());
        } catch (IllegalArgumentException e) {
            throw new BizException(400, "Invalid " + fieldLabel + ": malformed URL");
        }
        String scheme = uri.getScheme();
        if (scheme == null || !ALLOWED_SCHEMES.contains(scheme.toLowerCase())) {
            throw new BizException(400, fieldLabel + " must use http or https");
        }
        String host = uri.getHost();
        if (host == null || host.isBlank()) {
            throw new BizException(400, "Invalid " + fieldLabel + ": missing host");
        }
        if (isBlockedHost(host)) {
            throw new BizException(400, fieldLabel + " must not target internal or local addresses");
        }
    }

    public static void validateOptionalHexColor(String value, String fieldLabel) {
        if (value == null || value.isBlank()) {
            return;
        }
        if (!HEX_COLOR.matcher(value.trim()).matches()) {
            throw new BizException(400, fieldLabel + " must be a hex color (e.g. #1677ff)");
        }
    }

    private static boolean isBlockedHost(String host) {
        String normalized = host.toLowerCase();
        if ("localhost".equals(normalized) || normalized.endsWith(".localhost")) {
            return true;
        }
        if ("0.0.0.0".equals(normalized) || "::".equals(normalized) || "::1".equals(normalized)) {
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
