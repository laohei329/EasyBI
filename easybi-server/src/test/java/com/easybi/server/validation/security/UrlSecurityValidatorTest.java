package com.easybi.server.validation.security;

import com.easybi.common.exception.BizException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class UrlSecurityValidatorTest {

    @Test
    void acceptsPublicHttpsUrl() {
        assertDoesNotThrow(() -> UrlSecurityValidator.validateExternalUrl("https://example.com/a.png", "url"));
    }

    @Test
    void rejectsLocalhost() {
        assertThrows(BizException.class,
                () -> UrlSecurityValidator.validateExternalUrl("http://localhost/x", "url"));
    }

    @Test
    void rejectsLoopbackIp() {
        assertThrows(BizException.class,
                () -> UrlSecurityValidator.validateExternalUrl("http://127.0.0.1/x", "url"));
    }

    @Test
    void rejectsLinkLocalMetadataIp() {
        assertThrows(BizException.class,
                () -> UrlSecurityValidator.validateExternalUrl("http://169.254.169.254/latest/meta-data", "url"));
    }

    @Test
    void rejectsPrivateNetworkIp() {
        assertThrows(BizException.class,
                () -> UrlSecurityValidator.validateExternalUrl("http://192.168.1.1/logo.png", "url"));
    }

    @Test
    void acceptsHexColor() {
        assertDoesNotThrow(() -> UrlSecurityValidator.validateOptionalHexColor("#1677ff", "color"));
    }

    @Test
    void rejectsInvalidHexColor() {
        assertThrows(BizException.class,
                () -> UrlSecurityValidator.validateOptionalHexColor("red", "color"));
    }
}
