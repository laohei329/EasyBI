package com.easybi.query.cache;

import java.util.Optional;

/**
 * 查询结果 L2 缓存（由 server 层提供 Redis 等实现）。
 */
public interface QueryCache {

    <T> Optional<T> get(String key, Class<T> type);

    void put(String key, Object value, int ttlSeconds);

    void evictByPrefix(String prefix);
}
