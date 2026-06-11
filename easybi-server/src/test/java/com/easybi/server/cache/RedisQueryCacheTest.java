package com.easybi.server.cache;

import com.easybi.query.cache.CacheKeyGenerator;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.Cursor;
import org.springframework.data.redis.core.ScanOptions;
import org.springframework.data.redis.core.SetOperations;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.time.Duration;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RedisQueryCacheTest {

    private static final String TENANT = "tenant-a";
    private static final String DATASET = "ds-1";
    private static final String CACHE_KEY =
            "easybi:query:tenant:" + TENANT + ":ds:" + DATASET + ":abc123";

    @Mock
    StringRedisTemplate redis;
    @Mock
    ValueOperations<String, String> valueOps;
    @Mock
    SetOperations<String, String> setOps;

    ObjectMapper objectMapper = new ObjectMapper();
    RedisQueryCache cache;

    @BeforeEach
    void setUp() {
        cache = new RedisQueryCache(redis, objectMapper);
    }

    @Test
    void put_indexesTenantDatasetAndMetaSets() throws Exception {
        when(redis.opsForValue()).thenReturn(valueOps);
        when(redis.opsForSet()).thenReturn(setOps);

        cache.put(CACHE_KEY, List.of("row"), 60);

        verify(valueOps).set(eq(CACHE_KEY), eq(objectMapper.writeValueAsString(List.of("row"))),
                eq(Duration.ofSeconds(60)));
        verify(setOps).add("easybi:query:index:tenant:" + TENANT, CACHE_KEY);
        verify(setOps).add("easybi:query:index:tenant:" + TENANT + ":ds:" + DATASET, CACHE_KEY);
        verify(setOps).add("easybi:query:index:tenant:" + TENANT + ":ds-indexes",
                "easybi:query:index:tenant:" + TENANT + ":ds:" + DATASET);
        verify(redis).expire(eq("easybi:query:index:tenant:" + TENANT + ":ds-indexes"), any(Duration.class));
    }

    @Test
    void get_returnsDeserializedValue() throws Exception {
        when(redis.opsForValue()).thenReturn(valueOps);
        when(valueOps.get(CACHE_KEY)).thenReturn(objectMapper.writeValueAsString(List.of("a")));

        Optional<List> hit = cache.get(CACHE_KEY, List.class);

        assertThat(hit).isPresent();
        assertThat(hit.get()).containsExactly("a");
    }

    @Test
    void evictByPrefix_dataset_usesIndexWithoutScan() {
        when(redis.opsForSet()).thenReturn(setOps);
        when(setOps.members("easybi:query:index:tenant:" + TENANT + ":ds:" + DATASET))
                .thenReturn(Set.of(CACHE_KEY));

        cache.evictByPrefix(CacheKeyGenerator.datasetPrefix(TENANT, DATASET));

        verify(redis).unlink(List.of(CACHE_KEY));
        verify(redis).delete("easybi:query:index:tenant:" + TENANT + ":ds:" + DATASET);
        verify(redis, never()).scan(any(ScanOptions.class));
    }

    @Test
    void evictByPrefix_tenant_cleansDatasetIndexesViaMetaSet() {
        when(redis.opsForSet()).thenReturn(setOps);
        String tenantIndex = "easybi:query:index:tenant:" + TENANT;
        String datasetIndex = tenantIndex + ":ds:" + DATASET;
        String metaKey = tenantIndex + ":ds-indexes";
        when(setOps.members(tenantIndex)).thenReturn(Set.of(CACHE_KEY));
        when(setOps.members(metaKey)).thenReturn(Set.of(datasetIndex));

        cache.evictByPrefix(CacheKeyGenerator.tenantPrefix(TENANT));

        verify(redis).unlink(List.of(CACHE_KEY));
        verify(redis).delete(Set.of(datasetIndex));
        verify(redis).delete(metaKey);
        verify(redis).delete(tenantIndex);
        verify(redis, never()).keys(any());
        verify(redis, never()).scan(any(ScanOptions.class));
    }

    @Test
    @SuppressWarnings("unchecked")
    void evictByPrefix_fallsBackToScanWhenIndexMissing() {
        String prefix = "easybi:query:legacy:";
        Cursor<String> cursor = mock(Cursor.class);
        when(cursor.hasNext()).thenReturn(true, false);
        when(cursor.next()).thenReturn(prefix + "k1");
        when(redis.scan(any(ScanOptions.class))).thenReturn(cursor);

        cache.evictByPrefix(prefix);

        ArgumentCaptor<List<String>> batch = ArgumentCaptor.forClass(List.class);
        verify(redis).unlink(batch.capture());
        assertThat(batch.getValue()).containsExactly(prefix + "k1");
    }
}
