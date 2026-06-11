package com.easybi.server.service.query;

import com.easybi.common.exception.BizException;
import com.easybi.server.config.QueryProperties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;

import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class QueryConcurrencyLimiterTest {

    @Mock
    StringRedisTemplate redis;

    private final QueryProperties queryProperties = new QueryProperties(300, 1, 30_000, 100, 1000, 10_000, 4);

    @BeforeEach
    void stubRedisExecute() {
        lenient().when(redis.execute(any(DefaultRedisScript.class), anyList())).thenReturn(0L);
        lenient().when(redis.execute(any(DefaultRedisScript.class), anyList(), any(), any())).thenReturn(0L);
    }

    @Test
    void runWithLimit_usesLocalSemaphoreWhenRedisAbsent() {
        QueryConcurrencyLimiter limiter = new QueryConcurrencyLimiter(queryProperties, null);
        AtomicInteger counter = new AtomicInteger();

        String result = limiter.runWithLimit("src-1", 2, () -> {
            counter.incrementAndGet();
            return "ok";
        });

        assertEquals("ok", result);
        assertEquals(1, counter.get());
    }

    @Test
    void runWithLimit_usesLuaAcquireAndReleaseWhenRedisAvailable() {
        when(redis.execute(any(DefaultRedisScript.class), anyList(), any(), any()))
                .thenReturn(1L, 0L);

        QueryConcurrencyLimiter limiter = new QueryConcurrencyLimiter(queryProperties, redis);

        String result = limiter.runWithLimit("src-1", 2, () -> "done");

        assertEquals("done", result);
        verify(redis, atLeastOnce()).execute(any(DefaultRedisScript.class), anyList(), any(), any());
    }

    @Test
    void runWithLimit_redisBusy_throws503() {
        QueryConcurrencyLimiter limiter = new QueryConcurrencyLimiter(queryProperties, redis);

        BizException ex = assertThrows(BizException.class,
                () -> limiter.runWithLimit("src-1", 1, () -> "never"));
        assertEquals(503, ex.getCode());
    }
}
