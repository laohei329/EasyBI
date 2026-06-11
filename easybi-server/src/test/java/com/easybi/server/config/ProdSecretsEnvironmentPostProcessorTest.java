package com.easybi.server.config;

import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringApplication;
import org.springframework.core.env.MapPropertySource;
import org.springframework.mock.env.MockEnvironment;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ProdSecretsEnvironmentPostProcessorTest {

    private final ProdSecretsEnvironmentPostProcessor processor = new ProdSecretsEnvironmentPostProcessor();

    @Test
    void rejectsMissingJwtSecretInProd() {
        MockEnvironment env = new MockEnvironment();
        env.setActiveProfiles("prod");
        env.setProperty("easybi.crypto.secret-key", "012345678901234567890123456789012");
        assertThrows(IllegalStateException.class, () -> processor.postProcessEnvironment(env, mockApp()));
    }

    @Test
    void rejectsDevPlaceholderInProd() {
        MockEnvironment env = new MockEnvironment();
        env.setActiveProfiles("prod");
        env.setProperty("easybi.jwt.secret", "easybi-dev-jwt-secret-key-at-least-32-chars-long");
        env.setProperty("easybi.crypto.secret-key", "012345678901234567890123456789012");
        assertThrows(IllegalStateException.class, () -> processor.postProcessEnvironment(env, mockApp()));
    }

    @Test
    void acceptsValidProdSecrets() {
        MockEnvironment env = new MockEnvironment();
        env.setActiveProfiles("prod");
        env.setProperty("easybi.jwt.secret", "01234567890123456789012345678901");
        env.setProperty("easybi.crypto.secret-key", "012345678901234567890123456789012");
        assertDoesNotThrow(() -> processor.postProcessEnvironment(env, mockApp()));
    }

    @Test
    void productionDeployRequiresProdProfile() {
        MockEnvironment env = new MockEnvironment();
        env.setActiveProfiles("dev");
        env.getPropertySources().addFirst(new MapPropertySource("test", java.util.Map.of("EASYBI_ENV", "production")));
        assertThrows(IllegalStateException.class, () -> processor.postProcessEnvironment(env, mockApp()));
    }

    private static SpringApplication mockApp() {
        return new SpringApplication(Object.class);
    }
}
