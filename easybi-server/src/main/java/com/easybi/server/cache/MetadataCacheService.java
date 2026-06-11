package com.easybi.server.cache;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

/**
 * 数据源元数据 L3 本地缓存（schema / 表 / 列）。
 */
@Service
public class MetadataCacheService {

    private static final Logger log = LoggerFactory.getLogger(MetadataCacheService.class);

    private final boolean enabled;
    private final Cache<String, Object> cache;

    public MetadataCacheService(
            @Value("${easybi.metadata.cache.enabled:true}") boolean enabled,
            @Value("${easybi.metadata.cache.ttl-minutes:5}") long ttlMinutes) {
        this.enabled = enabled;
        this.cache = Caffeine.newBuilder()
                .expireAfterWrite(Duration.ofMinutes(Math.max(1, ttlMinutes)))
                .maximumSize(10_000)
                .build();
        log.info("[EasyBI] Metadata Caffeine L3 cache enabled={}, ttl={}min", enabled, ttlMinutes);
    }

    @SuppressWarnings("unchecked")
    public <T> T get(String key, java.util.function.Supplier<T> loader) {
        if (!enabled) {
            return loader.get();
        }
        return (T) cache.get(key, k -> loader.get());
    }

    public void evictDataSource(String dataSourceId) {
        if (!enabled) {
            return;
        }
        String prefix = dataSourceId + ":";
        List<String> keys = new ArrayList<>();
        for (String k : cache.asMap().keySet()) {
            if (k.startsWith(prefix)) {
                keys.add(k);
            }
        }
        keys.forEach(cache::invalidate);
        log.info("[EasyBI] Metadata cache evicted for datasource {}", dataSourceId);
    }
}
