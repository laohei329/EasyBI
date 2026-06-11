package com.easybi.server.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

/**
 * Web 层配置：CORS 等。绑定 {@code easybi.web.*}，见根目录 {@code .env} 中 {@code EASYBI_CORS_ORIGINS}。
 */
@ConfigurationProperties(prefix = "easybi.web")
public record WebProperties(
        /** 允许的前端源；由 application.yml / EASYBI_CORS_ORIGINS 配置，不在 Java 层硬编码回退。 */
        List<String> corsAllowedOrigins,
        /** 可信反代地址；精确 IP 或 CIDR（如 10.0.0.0/8）。仅 remoteAddr 命中时才解析 X-Forwarded-For。 */
        List<String> trustedProxies,
        /** 允许的 Origin 模式（dev 下用于局域网 IP，与 {@link #corsAllowedOrigins} 合并生效）。 */
        List<String> corsAllowedOriginPatterns
) {
    public WebProperties {
        if (corsAllowedOrigins == null) {
            corsAllowedOrigins = List.of();
        }
        if (trustedProxies == null) {
            trustedProxies = List.of();
        }
        if (corsAllowedOriginPatterns == null) {
            corsAllowedOriginPatterns = List.of();
        }
    }

    /** CORS / WebSocket 握手允许的 Origin 列表（精确源 + 模式）。 */
    public List<String> effectiveCorsOrigins() {
        if (corsAllowedOrigins.isEmpty() && corsAllowedOriginPatterns.isEmpty()) {
            return List.of("*");
        }
        var merged = new java.util.ArrayList<String>(corsAllowedOrigins.size() + corsAllowedOriginPatterns.size());
        merged.addAll(corsAllowedOrigins);
        merged.addAll(corsAllowedOriginPatterns);
        return merged;
    }
}
