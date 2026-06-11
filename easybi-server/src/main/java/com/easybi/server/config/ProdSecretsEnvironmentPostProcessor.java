package com.easybi.server.config;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.Profiles;

import java.util.List;
import java.util.Locale;

/**
 * 生产 profile 启动前校验 JWT / 加密密钥非占位符；EASYBI_ENV=production 时强制激活 prod profile。
 */
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class ProdSecretsEnvironmentPostProcessor implements EnvironmentPostProcessor {

    private static final List<String> PLACEHOLDER_SECRETS = List.of(
            "easybi-dev-jwt-secret-key-at-least-32-chars-long",
            "easybi-dev-crypto-secret-key-32chars-min",
            "change-me",
            "changeme",
            "your-secret-here");

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        String deployEnv = environment.getProperty("EASYBI_ENV", "").trim();
        boolean productionDeploy = "production".equalsIgnoreCase(deployEnv);
        boolean prodProfile = environment.acceptsProfiles(Profiles.of("prod"));

        if (productionDeploy && !prodProfile) {
            throw new IllegalStateException(
                    "EASYBI_ENV=production requires SPRING_PROFILES_ACTIVE=prod");
        }

        if (!prodProfile) {
            return;
        }

        validateSecret("JWT_SECRET", environment.getProperty("easybi.jwt.secret"));
        validateSecret("CRYPTO_SECRET_KEY", environment.getProperty("easybi.crypto.secret-key"));
    }

    private static void validateSecret(String name, String value) {
        if (value == null || value.isBlank()) {
            throw new IllegalStateException(name + " must be set in production (profile=prod)");
        }
        String normalized = value.trim().toLowerCase(Locale.ROOT);
        if (PLACEHOLDER_SECRETS.contains(normalized)) {
            throw new IllegalStateException(name + " must not use a development placeholder in production");
        }
        if (normalized.length() < 32) {
            throw new IllegalStateException(name + " must be at least 32 characters in production");
        }
    }
}
