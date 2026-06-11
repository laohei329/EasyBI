package com.easybi.server.validation.security;

import com.easybi.common.exception.BizException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class JdbcUrlHostValidatorTest {

    @Test
    void rejectsBlankUrl() {
        assertThrows(BizException.class,
                () -> JdbcUrlHostValidator.validateJdbcUrl("  ", "JDBC URL", true));
    }

    @Test
    void allowsLocalhostWhenConfigured() {
        assertDoesNotThrow(() ->
                JdbcUrlHostValidator.validateJdbcUrl(
                        "jdbc:mysql://127.0.0.1:3306/demo", "JDBC URL", true));
    }
}
