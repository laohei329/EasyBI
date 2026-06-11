package com.easybi.server.security;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 跟踪用户当前有效 Access Token jti；登出/改密/重新登录后旧 Access 立即失效。
 * 生产有 Redis 时跨实例共享；dev 无 Redis 时进程内 Map。
 */
@Component
public class ActiveAccessTokenService {

    private static final String REDIS_PREFIX = "easybi:access-jti:";

    private final StringRedisTemplate redis;
    private final ConcurrentHashMap<String, String> memory = new ConcurrentHashMap<>();

    public ActiveAccessTokenService(@Autowired(required = false) StringRedisTemplate redis) {
        this.redis = redis;
    }

    public void setActiveJti(String userId, String jti, long ttlMinutes) {
        if (userId == null || userId.isBlank() || jti == null || jti.isBlank()) {
            return;
        }
        if (redis != null) {
            redis.opsForValue().set(
                    REDIS_PREFIX + userId,
                    jti,
                    Duration.ofMinutes(Math.max(ttlMinutes, 1)));
        } else {
            memory.put(userId, jti);
        }
    }

    public void invalidateUser(String userId) {
        if (userId == null || userId.isBlank()) {
            return;
        }
        if (redis != null) {
            redis.delete(REDIS_PREFIX + userId);
        } else {
            memory.remove(userId);
        }
    }

    public boolean isActive(String userId, String jti) {
        if (userId == null || userId.isBlank() || jti == null || jti.isBlank()) {
            return false;
        }
        String active = redis != null
                ? redis.opsForValue().get(REDIS_PREFIX + userId)
                : memory.get(userId);
        return jti.equals(active);
    }
}
