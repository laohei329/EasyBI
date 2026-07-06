package com.easybi.server.validation.security;

import com.easybi.common.exception.BizException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class PublishTokenValidatorTest {

    private static final String VALID = "01234567890123456789012345678901";

    @Test
    void acceptsUuidLikeToken() {
        assertDoesNotThrow(() -> PublishTokenValidator.validate(VALID));
    }

    @Test
    void rejectsShortToken() {
        BizException ex = assertThrows(BizException.class,
                () -> PublishTokenValidator.validate("pub-token"));
        assertEquals(404, ex.getCode());
    }

    @Test
    void rejectsLegacyDemoToken() {
        BizException ex = assertThrows(BizException.class,
                () -> PublishTokenValidator.validate("demo-sales-publish"));
        assertEquals(404, ex.getCode());
    }

    @Test
    void rejectsStoredHashAsUrlToken() {
        String storedHash = "a".repeat(64);
        BizException ex = assertThrows(BizException.class,
                () -> PublishTokenValidator.validate(storedHash));
        assertEquals(404, ex.getCode());
    }
}
