package com.easybi.server.service;

import com.easybi.common.exception.BizException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class RequestRateLimiterTest {

    private RequestRateLimiter limiter;

    @BeforeEach
    void setUp() {
        limiter = new RequestRateLimiter(null);
    }

    @Test
    void allowsRequestsWithinLimit() {
        for (int i = 0; i < 10; i++) {
            assertDoesNotThrow(() -> limiter.checkLoginAllowed("127.0.0.1:admin"));
        }
    }

    @Test
    void blocksWhenExceedingLimit() {
        for (int i = 0; i < 10; i++) {
            limiter.checkLoginAllowed("127.0.0.1:viewer");
        }
        assertThrows(BizException.class, () -> limiter.checkLoginAllowed("127.0.0.1:viewer"));
    }

    @Test
    void refreshScope_blocksWhenExceedingLimit() {
        for (int i = 0; i < 30; i++) {
            limiter.checkRefreshAllowed("127.0.0.1");
        }
        assertThrows(BizException.class, () -> limiter.checkRefreshAllowed("127.0.0.1"));
    }

    @Test
    void ignoresBlankClientKey() {
        assertDoesNotThrow(() -> limiter.checkLoginAllowed("  "));
    }
}
