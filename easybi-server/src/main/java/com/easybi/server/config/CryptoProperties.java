package com.easybi.server.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * AES 加密密钥配置，对应环境变量 {@code CRYPTO_SECRET_KEY}。
 */
@ConfigurationProperties(prefix = "easybi.crypto")
public record CryptoProperties(String secretKey) {
}
