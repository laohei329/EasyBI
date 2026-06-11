package com.easybi.server.service.query;

import com.easybi.common.exception.BizException;
import com.easybi.server.config.QueryProperties;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.function.Supplier;

/** 按数据源 sourceId 的并发限流；有 Redis 时 Lua 原子 acquire/release，否则进程内 Semaphore。 */
@Component
public class QueryConcurrencyLimiter {

    private static final Duration REDIS_KEY_TTL = Duration.ofHours(1);
    private static final long REDIS_TTL_SECONDS = REDIS_KEY_TTL.toSeconds();

    private static final DefaultRedisScript<Long> ACQUIRE_SCRIPT = new DefaultRedisScript<>("""
            local key = KEYS[1]
            local limit = tonumber(ARGV[1])
            local ttl = tonumber(ARGV[2])
            local current = redis.call('INCR', key)
            if current == 1 then
              redis.call('EXPIRE', key, ttl)
            end
            if current <= limit then
              return 1
            end
            redis.call('DECR', key)
            return 0
            """, Long.class);

    private static final DefaultRedisScript<Long> RELEASE_SCRIPT = new DefaultRedisScript<>("""
            local key = KEYS[1]
            local current = redis.call('GET', key)
            if current and tonumber(current) > 0 then
              return redis.call('DECR', key)
            end
            return 0
            """, Long.class);

    private final QueryProperties queryProperties;
    private final StringRedisTemplate redis;
    private final ConcurrentHashMap<String, Semaphore> sourceLimiters = new ConcurrentHashMap<>();

    public QueryConcurrencyLimiter(QueryProperties queryProperties,
                                   @Autowired(required = false) StringRedisTemplate redis) {
        this.queryProperties = queryProperties;
        this.redis = redis;
    }

    public void syncSourceLimit(String sourceId, int maxPool) {
        if (sourceId == null || sourceId.isBlank()) {
            return;
        }
        sourceLimiters.put(sourceId, new Semaphore(Math.max(1, maxPool)));
    }

    public <T> T runWithLimit(String sourceId, int maxPool, Supplier<T> action) {
        if (redis != null) {
            return runWithRedisLimit(sourceId, maxPool, action);
        }
        return runWithLocalLimit(sourceId, maxPool, action);
    }

    private <T> T runWithLocalLimit(String sourceId, int maxPool, Supplier<T> action) {
        Semaphore limiter = sourceLimiters.computeIfAbsent(
                sourceId, k -> new Semaphore(Math.max(1, maxPool)));
        boolean acquired = false;
        try {
            acquired = limiter.tryAcquire(queryProperties.acquireTimeoutSeconds(), TimeUnit.SECONDS);
            if (!acquired) {
                throw new BizException(503, "Query queue busy, try again later");
            }
            return action.get();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new BizException(503, "Query interrupted");
        } finally {
            if (acquired) {
                limiter.release();
            }
        }
    }

    private <T> T runWithRedisLimit(String sourceId, int maxPool, Supplier<T> action) {
        String key = redisKey(sourceId);
        int limit = Math.max(1, maxPool);
        long deadlineNanos = System.nanoTime()
                + TimeUnit.SECONDS.toNanos(queryProperties.acquireTimeoutSeconds());
        boolean acquired = false;
        try {
            while (System.nanoTime() < deadlineNanos) {
                if (tryAcquireRedis(key, limit)) {
                    acquired = true;
                    break;
                }
                Thread.sleep(50);
            }
            if (!acquired) {
                throw new BizException(503, "Query queue busy, try again later");
            }
            return action.get();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new BizException(503, "Query interrupted");
        } finally {
            if (acquired) {
                releaseRedis(key);
            }
        }
    }

    private boolean tryAcquireRedis(String key, int limit) {
        Long ok = redis.execute(
                ACQUIRE_SCRIPT,
                List.of(key),
                String.valueOf(limit),
                String.valueOf(REDIS_TTL_SECONDS));
        return ok != null && ok == 1L;
    }

    private void releaseRedis(String key) {
        redis.execute(RELEASE_SCRIPT, List.of(key));
    }

    static String redisKey(String sourceId) {
        return "easybi:query:concurrency:" + sourceId;
    }
}
