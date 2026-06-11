package com.easybi.query.cache;

import java.util.Optional;

/** 无 Redis 时的空实现。 */
public final class NoOpQueryCache implements QueryCache {

    public static final NoOpQueryCache INSTANCE = new NoOpQueryCache();

    private NoOpQueryCache() {
    }

    @Override
    public <T> Optional<T> get(String key, Class<T> type) {
        return Optional.empty();
    }

    @Override
    public void put(String key, Object value, int ttlSeconds) {
        // no-op
    }

    @Override
    public void evictByPrefix(String prefix) {
        // no-op
    }
}
