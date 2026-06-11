package com.easybi.server.validation.security;

import com.easybi.common.exception.BizException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class DataSourceHostValidatorTest {

    @Test
    void acceptsPublicIp() {
        assertDoesNotThrow(() -> DataSourceHostValidator.validateHost("1.1.1.1", "host"));
    }

    @Test
    void rejectsLocalhost() {
        assertThrows(BizException.class,
                () -> DataSourceHostValidator.validateHost("localhost", "host"));
    }

    @Test
    void rejectsLoopbackIp() {
        assertThrows(BizException.class,
                () -> DataSourceHostValidator.validateHost("127.0.0.1", "host"));
    }

    @Test
    void allowLocalhostWhenFlagSet() {
        assertDoesNotThrow(() -> DataSourceHostValidator.validateHost("localhost", "host", true));
        assertDoesNotThrow(() -> DataSourceHostValidator.validateHost("127.0.0.1", "host", true));
    }
}
