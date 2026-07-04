package com.easybi.server.cache;

import com.easybi.query.cache.CacheKeyGenerator;
import com.easybi.query.cache.QueryCache;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.data.redis.core.Cursor;
import org.springframework.data.redis.core.ScanOptions;
import org.springframework.data.redis.core.StringRedisTemplate;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Redis L2 查询结果缓存（带 dataset 索引，避免全量 SCAN 失效）。
 */
public class RedisQueryCache implements QueryCache {

    private static final int SCAN_COUNT = 256;
    private static final int UNLINK_BATCH = 500;
    private static final String INDEX_PREFIX = "easybi:query:index:";
    private static final Pattern KEY_PATTERN =
            Pattern.compile("^easybi:query:ds:([^:]+):");

    private final StringRedisTemplate redis;
    private final ObjectMapper objectMapper;

    public RedisQueryCache(StringRedisTemplate redis, ObjectMapper objectMapper) {
        this.redis = redis;
        this.objectMapper = objectMapper;
    }

    @Override
    public <T> Optional<T> get(String key, Class<T> type) {
        String json = redis.opsForValue().get(key);
        if (json == null) {
            return Optional.empty();
        }
        try {
            return Optional.of(objectMapper.readValue(json, type));
        } catch (JsonProcessingException e) {
            return Optional.empty();
        }
    }

    @Override
    public void put(String key, Object value, int ttlSeconds) {
        if (ttlSeconds <= 0) {
            return;
        }
        try {
            redis.opsForValue().set(key, objectMapper.writeValueAsString(value),
                    Duration.ofSeconds(ttlSeconds));
            indexKey(key, ttlSeconds);
        } catch (JsonProcessingException ignored) {
            // skip cache write
        }
    }

    @Override
    public void evictByPrefix(String prefix) {
        if (prefix == null || prefix.isBlank()) {
            return;
        }
        if (evictByIndex(prefix)) {
            return;
        }
        evictByScan(prefix);
    }

    private void indexKey(String key, int ttlSeconds) {
        Matcher matcher = KEY_PATTERN.matcher(key);
        if (!matcher.find()) {
            return;
        }
        String datasetId = matcher.group(1);
        Duration ttl = Duration.ofSeconds(Math.max(ttlSeconds + 60, ttlSeconds));
        String datasetIndex = datasetIndexKey(datasetId);
        redis.opsForSet().add(datasetIndex, key);
        redis.expire(datasetIndex, ttl);
    }

    private boolean evictByIndex(String prefix) {
        String indexKey = resolveIndexKey(prefix);
        if (indexKey == null) {
            return false;
        }
        Set<String> keys = redis.opsForSet().members(indexKey);
        if (keys == null || keys.isEmpty()) {
            redis.delete(indexKey);
            return true;
        }
        unlinkInBatches(new ArrayList<>(keys));
        redis.delete(indexKey);
        return true;
    }

    private String resolveIndexKey(String prefix) {
        String normalized = prefix.endsWith("*") ? prefix.substring(0, prefix.length() - 1) : prefix;
        if (normalized.equals(CacheKeyGenerator.queryPrefix().substring(0, CacheKeyGenerator.queryPrefix().length() - 1))
                || normalized.equals(CacheKeyGenerator.queryPrefix().replace(":", ""))) {
            return null;
        }
        if (!normalized.startsWith("easybi:query:ds:")) {
            return null;
        }
        String afterDs = normalized.substring("easybi:query:ds:".length());
        if (afterDs.isBlank()) {
            return null;
        }
        int colon = afterDs.indexOf(':');
        String datasetId = colon >= 0 ? afterDs.substring(0, colon) : afterDs;
        if (datasetId.isBlank()) {
            return null;
        }
        return datasetIndexKey(datasetId);
    }

    private static String datasetIndexKey(String datasetId) {
        return INDEX_PREFIX + "ds:" + datasetId;
    }

    private void evictByScan(String prefix) {
        String pattern = prefix.endsWith("*") ? prefix : prefix + "*";
        ScanOptions options = ScanOptions.scanOptions().match(pattern).count(SCAN_COUNT).build();
        List<String> batch = new ArrayList<>(UNLINK_BATCH);
        try (Cursor<String> cursor = redis.scan(options)) {
            while (cursor.hasNext()) {
                batch.add(cursor.next());
                if (batch.size() >= UNLINK_BATCH) {
                    unlinkInBatches(batch);
                    batch.clear();
                }
            }
        }
        if (!batch.isEmpty()) {
            unlinkInBatches(batch);
        }
    }

    private void unlinkInBatches(List<String> keys) {
        if (keys.isEmpty()) {
            return;
        }
        redis.unlink(keys);
    }
}
