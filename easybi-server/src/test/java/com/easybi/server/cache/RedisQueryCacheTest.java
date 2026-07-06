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

    private static final String USER_ID = "user-1";
    private static final String DATASET = "ds-1";
    private static final String CACHE_KEY =
            "easybi:query:u:" + USER_ID + ":ds:" + DATASET + ":abc123def4567890abcdef1234567890";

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
    void put_indexesUserAndDatasetSets() throws Exception {
        when(redis.opsForValue()).thenReturn(valueOps);
        when(redis.opsForSet()).thenReturn(setOps);

        cache.put(CACHE_KEY, List.of("row"), 60);

        verify(valueOps).set(eq(CACHE_KEY), eq(objectMapper.writeValueAsString(List.of("row"))),
                eq(Duration.ofSeconds(60)));
        verify(setOps).add("easybi:query:index:ds:" + DATASET, CACHE_KEY);
        verify(setOps).add("easybi:query:index:u:" + USER_ID, CACHE_KEY);
        verify(redis).expire(eq("easybi:query:index:ds:" + DATASET), any(Duration.class));
        verify(redis).expire(eq("easybi:query:index:u:" + USER_ID), any(Duration.class));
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
        when(setOps.members("easybi:query:index:ds:" + DATASET))
                .thenReturn(Set.of(CACHE_KEY));

        cache.evictByPrefix(CacheKeyGenerator.datasetPrefix(DATASET));

        verify(redis).unlink(List.of(CACHE_KEY));
        verify(redis).delete("easybi:query:index:ds:" + DATASET);
        verify(redis, never()).scan(any(ScanOptions.class));
    }

    @Test
    void evictByPrefix_user_usesUserIndexWithoutScan() {
        when(redis.opsForSet()).thenReturn(setOps);
        when(setOps.members("easybi:query:index:u:" + USER_ID))
                .thenReturn(Set.of(CACHE_KEY));

        cache.evictByPrefix(CacheKeyGenerator.userPrefix(USER_ID));

        verify(redis).unlink(List.of(CACHE_KEY));
        verify(redis).delete("easybi:query:index:u:" + USER_ID);
        verify(redis, never()).scan(any(ScanOptions.class));
    }

    @Test
    @SuppressWarnings("unchecked")
    void evictByPrefix_emptyUserIndex_fallsBackToScan() {
        when(redis.opsForSet()).thenReturn(setOps);
        when(setOps.members("easybi:query:index:u:" + USER_ID)).thenReturn(Set.of());
        Cursor<String> cursor = mock(Cursor.class);
        when(cursor.hasNext()).thenReturn(true, false);
        when(cursor.next()).thenReturn(CACHE_KEY);
        when(redis.scan(any(ScanOptions.class))).thenReturn(cursor);

        cache.evictByPrefix(CacheKeyGenerator.userPrefix(USER_ID));

        verify(redis).delete("easybi:query:index:u:" + USER_ID);
        ArgumentCaptor<List<String>> batch = ArgumentCaptor.forClass(List.class);
        verify(redis).unlink(batch.capture());
        assertThat(batch.getValue()).containsExactly(CACHE_KEY);
    }

    @Test
    @SuppressWarnings("unchecked")
    void evictByPrefix_emptyDatasetIndex_fallsBackToScanWithUserScopedPattern() {
        when(redis.opsForSet()).thenReturn(setOps);
        when(setOps.members("easybi:query:index:ds:" + DATASET)).thenReturn(Set.of());
        Cursor<String> cursor = mock(Cursor.class);
        when(cursor.hasNext()).thenReturn(true, false);
        when(cursor.next()).thenReturn(CACHE_KEY);
        when(redis.scan(any(ScanOptions.class))).thenReturn(cursor);

        cache.evictByPrefix(CacheKeyGenerator.datasetPrefix(DATASET));

        verify(redis).delete("easybi:query:index:ds:" + DATASET);
        ArgumentCaptor<ScanOptions> scanCaptor = ArgumentCaptor.forClass(ScanOptions.class);
        verify(redis).scan(scanCaptor.capture());
        assertThat(scanCaptor.getValue().getPattern())
                .isEqualTo(CacheKeyGenerator.datasetScanPattern(DATASET));
        ArgumentCaptor<List<String>> batch = ArgumentCaptor.forClass(List.class);
        verify(redis).unlink(batch.capture());
        assertThat(batch.getValue()).containsExactly(CACHE_KEY);
    }

    @Test
    void evictByPrefix_user_removesKeyFromDatasetIndex() {
        when(redis.opsForSet()).thenReturn(setOps);
        when(setOps.members("easybi:query:index:u:" + USER_ID))
                .thenReturn(Set.of(CACHE_KEY));

        cache.evictByPrefix(CacheKeyGenerator.userPrefix(USER_ID));

        verify(setOps).remove("easybi:query:index:ds:" + DATASET, CACHE_KEY);
    }

    @Test
    @SuppressWarnings("unchecked")
    void evictByPrefix_globalQueryPrefix_clearsIndexAndCache() {
        String prefix = CacheKeyGenerator.queryPrefix();
        when(redis.opsForSet()).thenReturn(setOps);
        Cursor<String> indexCursor = mock(Cursor.class);
        when(indexCursor.hasNext()).thenReturn(true, false);
        when(indexCursor.next()).thenReturn("easybi:query:index:ds:" + DATASET);
        Cursor<String> valueCursor = mock(Cursor.class);
        when(valueCursor.hasNext()).thenReturn(true, false);
        when(valueCursor.next()).thenReturn(CACHE_KEY);
        when(redis.scan(any(ScanOptions.class))).thenReturn(indexCursor, valueCursor);

        cache.evictByPrefix(prefix);

        verify(redis).unlink(List.of("easybi:query:index:ds:" + DATASET));
        verify(setOps).remove("easybi:query:index:ds:" + DATASET, CACHE_KEY);
        verify(setOps).remove("easybi:query:index:u:" + USER_ID, CACHE_KEY);
        ArgumentCaptor<List<String>> batch = ArgumentCaptor.forClass(List.class);
        verify(redis, org.mockito.Mockito.times(2)).unlink(batch.capture());
        assertThat(batch.getAllValues().stream().flatMap(List::stream).toList()).contains(CACHE_KEY);
    }
}
