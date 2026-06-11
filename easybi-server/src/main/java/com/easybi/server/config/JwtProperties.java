package com.easybi.server.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * JWT 配置，绑定 {@code easybi.jwt.*}（见 application.yml）。
 * <p>生产环境必须通过环境变量覆盖 {@code secret}。
 */
@ConfigurationProperties(prefix = "easybi.jwt")
public record JwtProperties(
        /** HMAC 密钥，长度建议 ≥ 32 字符。 */
        String secret,
        /** Access Token 有效期（分钟），默认 30。 */
        long accessExpirationMinutes,
        /** Refresh Token 有效期（天），默认 7。 */
        long refreshExpirationDays
) {
}
