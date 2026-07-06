package com.easybi.server.cache;

import com.easybi.query.cache.QueryCacheCoherency;
import org.springframework.data.redis.core.StringRedisTemplate;

import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

/**
 * 查询缓存 generation 跟踪；有 Redis 时跨实例共享，无 Redis 时进程内计数。
 */
public class QueryCacheCoherencyService implements QueryCacheCoherency {

    private static final String REDIS_GLOBAL = "easybi:query:gen:global";
    private static final String REDIS_DATASET_PREFIX = "easybi:query:gen:dataset:";
    private static final String REDIS_USER_PREFIX = "easybi:query:gen:user:";

    private final StringRedisTemplate redis;
    private final AtomicLong memoryGlobal = new AtomicLong(0);
    private final ConcurrentHashMap<String, AtomicLong> memoryDataset = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, AtomicLong> memoryUser = new ConcurrentHashMap<>();

    public QueryCacheCoherencyService(StringRedisTemplate redis) {
        this.redis = redis;
    }

    @Override
    public Snapshot capture(String datasetId, String userId) {
        return new Snapshot(
                currentGlobal(),
                currentDataset(datasetId),
                currentUser(userId));
    }

    @Override
    public boolean stillValid(Snapshot snapshot, String datasetId, String userId) {
        if (snapshot == null) {
            return false;
        }
        if (snapshot.globalGeneration() != currentGlobal()) {
            return false;
        }
        if (datasetId != null && !datasetId.isBlank()
                && snapshot.datasetGeneration() != currentDataset(datasetId)) {
            return false;
        }
        if (userId != null && !userId.isBlank()
                && snapshot.userGeneration() != currentUser(userId)) {
            return false;
        }
        return true;
    }

    @Override
    public void bumpGlobal() {
        if (redis != null) {
            redis.opsForValue().increment(REDIS_GLOBAL);
        } else {
            memoryGlobal.incrementAndGet();
        }
    }

    @Override
    public void bumpDataset(String datasetId) {
        if (datasetId == null || datasetId.isBlank()) {
            return;
        }
        if (redis != null) {
            redis.opsForValue().increment(REDIS_DATASET_PREFIX + datasetId);
        } else {
            memoryDataset.computeIfAbsent(datasetId, ignored -> new AtomicLong(0)).incrementAndGet();
        }
    }

    @Override
    public void bumpUser(String userId) {
        if (userId == null || userId.isBlank()) {
            return;
        }
        if (redis != null) {
            redis.opsForValue().increment(REDIS_USER_PREFIX + userId);
        } else {
            memoryUser.computeIfAbsent(userId, ignored -> new AtomicLong(0)).incrementAndGet();
        }
    }

    private long currentGlobal() {
        if (redis != null) {
            return parseCounter(redis.opsForValue().get(REDIS_GLOBAL));
        }
        return memoryGlobal.get();
    }

    private long currentDataset(String datasetId) {
        if (datasetId == null || datasetId.isBlank()) {
            return 0;
        }
        if (redis != null) {
            return parseCounter(redis.opsForValue().get(REDIS_DATASET_PREFIX + datasetId));
        }
        AtomicLong counter = memoryDataset.get(datasetId);
        return counter != null ? counter.get() : 0;
    }

    private long currentUser(String userId) {
        if (userId == null || userId.isBlank()) {
            return 0;
        }
        if (redis != null) {
            return parseCounter(redis.opsForValue().get(REDIS_USER_PREFIX + userId));
        }
        AtomicLong counter = memoryUser.get(userId);
        return counter != null ? counter.get() : 0;
    }

    private static long parseCounter(String value) {
        if (value == null || value.isBlank()) {
            return 0;
        }
        try {
            return Long.parseLong(value);
        } catch (NumberFormatException ignored) {
            return 0;
        }
    }
}
