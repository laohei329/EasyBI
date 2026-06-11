package com.easybi.server.service;

import com.easybi.common.exception.BizException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * 滑动窗口限流：生产有 Redis 时跨实例共享；dev 无 Redis 时回退进程内桶。
 */
@Component
public class RequestRateLimiter {

    public static final String SCOPE_LOGIN = "login";
    public static final String SCOPE_REFRESH = "refresh";
    public static final String SCOPE_PUBLIC_QUERY = "public-query";
    public static final String SCOPE_PUBLIC_METADATA = "public-metadata";
    public static final String SCOPE_WS_HANDSHAKE = "ws-handshake";

    private static final int DEFAULT_MAX_ATTEMPTS = 10;
    private static final long DEFAULT_WINDOW_SECONDS = 60;
    private static final int PUBLIC_QUERY_MAX_ATTEMPTS = 60;
    private static final int PUBLIC_METADATA_MAX_ATTEMPTS = 120;
    private static final int WS_HANDSHAKE_MAX_ATTEMPTS = 30;

    private static final int REFRESH_MAX_ATTEMPTS = 30;

    private final StringRedisTemplate redis;
    private final ConcurrentHashMap<String, Window> memoryBuckets = new ConcurrentHashMap<>();

    public RequestRateLimiter(@Autowired(required = false) StringRedisTemplate redis) {
        this.redis = redis;
    }

    public void checkLoginAllowed(String clientKey) {
        checkAllowed(SCOPE_LOGIN, clientKey, DEFAULT_MAX_ATTEMPTS, DEFAULT_WINDOW_SECONDS);
    }

    public void checkRefreshAllowed(String clientKey) {
        checkAllowed(SCOPE_REFRESH, clientKey, REFRESH_MAX_ATTEMPTS, DEFAULT_WINDOW_SECONDS);
    }

    public void checkPublicQueryAllowed(String clientKey) {
        checkAllowed(SCOPE_PUBLIC_QUERY, clientKey, PUBLIC_QUERY_MAX_ATTEMPTS, DEFAULT_WINDOW_SECONDS);
    }

    public void checkPublicMetadataAllowed(String clientKey) {
        checkAllowed(SCOPE_PUBLIC_METADATA, clientKey, PUBLIC_METADATA_MAX_ATTEMPTS, DEFAULT_WINDOW_SECONDS);
    }

    public void checkWsHandshakeAllowed(String clientKey) {
        checkAllowed(SCOPE_WS_HANDSHAKE, clientKey, WS_HANDSHAKE_MAX_ATTEMPTS, DEFAULT_WINDOW_SECONDS);
    }

    public void checkAllowed(String scope, String clientKey, int maxAttempts, long windowSeconds) {
        if (clientKey == null || clientKey.isBlank()) {
            return;
        }
        String key = scope + ":" + clientKey.trim().toLowerCase();
        if (redis != null) {
            checkRedis(key, maxAttempts, windowSeconds);
        } else {
            checkMemory(key, maxAttempts, windowSeconds);
        }
    }

    private void checkRedis(String key, int maxAttempts, long windowSeconds) {
        String redisKey = "easybi:ratelimit:" + key;
        Long count = redis.opsForValue().increment(redisKey);
        if (count != null && count == 1L) {
            redis.expire(redisKey, Duration.ofSeconds(windowSeconds));
        }
        if (count != null && count > maxAttempts) {
            throw new BizException(429, "Too many requests, try again later");
        }
    }

    private void checkMemory(String key, int maxAttempts, long windowSeconds) {
        long now = Instant.now().getEpochSecond();
        Window window = memoryBuckets.compute(key, (k, existing) -> {
            if (existing == null || now - existing.windowStart >= windowSeconds) {
                return new Window(now, new AtomicInteger(1));
            }
            existing.count.incrementAndGet();
            return existing;
        });
        if (window.count.get() > maxAttempts) {
            throw new BizException(429, "Too many requests, try again later");
        }
    }

    private static final class Window {
        private final long windowStart;
        private final AtomicInteger count;

        private Window(long windowStart, AtomicInteger count) {
            this.windowStart = windowStart;
            this.count = count;
        }
    }
}
