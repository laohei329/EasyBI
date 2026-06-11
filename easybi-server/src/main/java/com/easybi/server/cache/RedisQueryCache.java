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
 * Redis L2 查询结果缓存（带 tenant/dataset 索引，避免全量 SCAN 失效）。
 */
public class RedisQueryCache implements QueryCache {

    private static final int SCAN_COUNT = 256;
    private static final int UNLINK_BATCH = 500;
    private static final String INDEX_PREFIX = "easybi:query:index:";
    private static final Pattern KEY_PATTERN =
            Pattern.compile("^easybi:query:tenant:([^:]+):ds:([^:]+):");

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
        String tenantId = matcher.group(1);
        String datasetId = matcher.group(2);
        Duration ttl = Duration.ofSeconds(Math.max(ttlSeconds + 60, ttlSeconds));
        String tenantIndex = tenantIndexKey(tenantId);
        String datasetIndex = datasetIndexKey(tenantId, datasetId);
        String metaKey = tenantDatasetIndexesMetaKey(tenantId);
        redis.opsForSet().add(tenantIndex, key);
        redis.expire(tenantIndex, ttl);
        redis.opsForSet().add(datasetIndex, key);
        redis.expire(datasetIndex, ttl);
        redis.opsForSet().add(metaKey, datasetIndex);
        redis.expire(metaKey, ttl);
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
        if (prefix.equals(CacheKeyGenerator.tenantPrefix(extractTenantId(prefix)))) {
            String tenantId = extractTenantId(prefix);
            if (tenantId != null) {
                String metaKey = tenantDatasetIndexesMetaKey(tenantId);
                Set<String> datasetIndexes = redis.opsForSet().members(metaKey);
                if (datasetIndexes != null && !datasetIndexes.isEmpty()) {
                    redis.delete(datasetIndexes);
                }
                redis.delete(metaKey);
            }
        }
        return true;
    }

    private String resolveIndexKey(String prefix) {
        String normalized = prefix.endsWith("*") ? prefix.substring(0, prefix.length() - 1) : prefix;
        if (!normalized.startsWith("easybi:query:tenant:")) {
            return null;
        }
        String afterTenant = normalized.substring("easybi:query:tenant:".length());
        int dsIdx = afterTenant.indexOf(":ds:");
        if (dsIdx < 0) {
            String tenantId = stripTenantSegment(afterTenant);
            if (tenantId == null || tenantId.isBlank()) {
                return null;
            }
            return tenantIndexKey(tenantId);
        }
        String tenantId = afterTenant.substring(0, dsIdx);
        String rest = afterTenant.substring(dsIdx + ":ds:".length());
        if (tenantId.isBlank() || rest.isBlank()) {
            return null;
        }
        int colon = rest.indexOf(':');
        String datasetId = colon >= 0 ? rest.substring(0, colon) : rest;
        if (datasetId.isBlank()) {
            return null;
        }
        return datasetIndexKey(tenantId, datasetId);
    }

    private static String extractTenantId(String tenantPrefix) {
        String p = tenantPrefix.endsWith("*")
                ? tenantPrefix.substring(0, tenantPrefix.length() - 1)
                : tenantPrefix;
        if (!p.startsWith("easybi:query:tenant:")) {
            return null;
        }
        return stripTenantSegment(p.substring("easybi:query:tenant:".length()));
    }

    private static String stripTenantSegment(String segment) {
        if (segment == null || segment.isBlank()) {
            return null;
        }
        return segment.endsWith(":")
                ? segment.substring(0, segment.length() - 1)
                : segment;
    }

    private static String tenantIndexKey(String tenantId) {
        return INDEX_PREFIX + "tenant:" + tenantId;
    }

    /** 租户下各 dataset 索引 SET 的注册表（避免 tenant 失效时使用 KEYS）。 */
    private static String tenantDatasetIndexesMetaKey(String tenantId) {
        return INDEX_PREFIX + "tenant:" + tenantId + ":ds-indexes";
    }

    private static String datasetIndexKey(String tenantId, String datasetId) {
        return INDEX_PREFIX + "tenant:" + tenantId + ":ds:" + datasetId;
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
