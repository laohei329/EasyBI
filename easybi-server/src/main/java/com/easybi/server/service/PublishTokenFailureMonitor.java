package com.easybi.server.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * 公开 publish_token 探测失败计数：超阈值写 WARN 日志（便于 SIEM/告警接入）。
 */
@Component
public class PublishTokenFailureMonitor {

    private static final Logger log = LoggerFactory.getLogger(PublishTokenFailureMonitor.class);

    public static final String SCOPE = "publish-token-failure";
    private static final int MAX_FAILURES = 20;
    private static final long WINDOW_SECONDS = 300;

    private final StringRedisTemplate redis;
    private final ConcurrentHashMap<String, Window> memoryBuckets = new ConcurrentHashMap<>();

    public PublishTokenFailureMonitor(@Autowired(required = false) StringRedisTemplate redis) {
        this.redis = redis;
    }

    public void recordFailure(String clientIp, String publishToken) {
        if (clientIp == null || clientIp.isBlank()) {
            return;
        }
        String key = SCOPE + ":" + clientIp.trim().toLowerCase();
        long count = redis != null ? incrementRedis(key) : incrementMemory(key);
        if (count > MAX_FAILURES) {
            log.warn(
                    "Suspicious publish token probing from {} ({} failures in {}s window, last token={})",
                    clientIp,
                    count,
                    WINDOW_SECONDS,
                    maskToken(publishToken));
        }
    }

    private long incrementRedis(String key) {
        String redisKey = "easybi:ratelimit:" + key;
        Long count = redis.opsForValue().increment(redisKey);
        if (count != null && count == 1L) {
            redis.expire(redisKey, Duration.ofSeconds(WINDOW_SECONDS));
        }
        return count != null ? count : 0L;
    }

    private long incrementMemory(String key) {
        long now = Instant.now().getEpochSecond();
        Window window = memoryBuckets.compute(key, (k, existing) -> {
            if (existing == null || now - existing.windowStart >= WINDOW_SECONDS) {
                return new Window(now, new AtomicInteger(1));
            }
            existing.count.incrementAndGet();
            return existing;
        });
        return window.count.get();
    }

    private static String maskToken(String publishToken) {
        if (publishToken == null || publishToken.isBlank()) {
            return "";
        }
        String token = publishToken.trim();
        if (token.length() <= 8) {
            return "***";
        }
        return token.substring(0, 4) + "…" + token.substring(token.length() - 4);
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
