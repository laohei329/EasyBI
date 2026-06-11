package com.easybi.server.security;

/** 多租户登录：UserDetailsService 使用的 composite principal。 */
public final class TenantAuthKeys {

    private static final char SEP = '\0';

    private TenantAuthKeys() {
    }

    public static String composite(String tenantId, String username) {
        String tenant = tenantId != null && !tenantId.isBlank() ? tenantId.trim() : "default";
        return tenant + SEP + username;
    }

    public static String tenantFromComposite(String composite) {
        int sep = composite.indexOf(SEP);
        if (sep < 0) {
            return "default";
        }
        return composite.substring(0, sep);
    }

    public static String usernameFromComposite(String composite) {
        int sep = composite.indexOf(SEP);
        if (sep < 0) {
            return composite;
        }
        return composite.substring(sep + 1);
    }

    public static boolean hasTenantPrefix(String composite) {
        return composite.indexOf(SEP) >= 0;
    }
}
