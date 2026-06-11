package com.easybi.server.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "easybi.auth")
public record AuthProperties(
        /** prod 应为 true（HTTPS）；dev 可 false */
        boolean cookieSecure,
        /** Lax | Strict | None */
        String cookieSameSite
) {
    public AuthProperties {
        if (cookieSameSite == null || cookieSameSite.isBlank()) {
            cookieSameSite = "Lax";
        }
    }
}
