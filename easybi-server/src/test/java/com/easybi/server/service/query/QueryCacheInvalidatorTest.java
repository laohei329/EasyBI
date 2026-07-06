package com.easybi.server.service.query;

import com.easybi.query.cache.CacheKeyGenerator;
import com.easybi.query.cache.QueryCache;
import com.easybi.query.cache.QueryCacheCoherency;
import com.easybi.server.dto.ChartDto;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;

@ExtendWith(MockitoExtension.class)
class QueryCacheInvalidatorTest {

    @Mock
    QueryCache queryCache;

    @Mock
    QueryCacheCoherency cacheCoherency;

    @InjectMocks
    QueryCacheInvalidator invalidator;

    @Test
    void evictAfterDataSourceMutation_evictsDatasetsAndGlobalPrefix() {
        invalidator.evictAfterDataSourceMutation(List.of("ds-1", "ds-2"));

        verify(cacheCoherency).bumpDataset("ds-1");
        verify(cacheCoherency).bumpDataset("ds-2");
        verify(cacheCoherency).bumpGlobal();
        verify(queryCache).evictByPrefix(CacheKeyGenerator.datasetPrefix("ds-1"));
        verify(queryCache).evictByPrefix(CacheKeyGenerator.datasetPrefix("ds-2"));
        verify(queryCache).evictByPrefix(CacheKeyGenerator.queryPrefix());
    }

    @Test
    void evictAfterDashboardMutation_emptyCharts_stillSweepsGlobalPrefix() {
        invalidator.evictAfterDashboardMutation(List.<ChartDto>of());

        verify(cacheCoherency).bumpGlobal();
        verify(queryCache).evictByPrefix(CacheKeyGenerator.queryPrefix());
        verifyNoMoreInteractions(queryCache);
    }

    @Test
    void evictAfterDashboardMutation_evictsDatasetsAndGlobalPrefix() {
        invalidator.evictAfterDashboardMutation(List.of(
                        new ChartDto("c1", "w1", "ds-1", "bar", "t1", null),
                        new ChartDto("c2", "w2", "ds-1", "line", "t2", null),
                        new ChartDto("c3", "w3", "ds-2", "table", "t3", null)));

        verify(cacheCoherency).bumpDataset("ds-1");
        verify(cacheCoherency).bumpDataset("ds-2");
        verify(cacheCoherency).bumpGlobal();
        verify(queryCache).evictByPrefix(CacheKeyGenerator.datasetPrefix("ds-1"));
        verify(queryCache).evictByPrefix(CacheKeyGenerator.datasetPrefix("ds-2"));
        verify(queryCache).evictByPrefix(CacheKeyGenerator.queryPrefix());
    }

    @Test
    void evictDataset_usesDatasetPrefix() {
        invalidator.evictDataset("ds-9");
        verify(cacheCoherency).bumpDataset("ds-9");
        verify(queryCache).evictByPrefix(eq(CacheKeyGenerator.datasetPrefix("ds-9")));
    }

    @Test
    void evictByUser_usesUserPrefix() {
        invalidator.evictByUser("user-42");
        verify(cacheCoherency).bumpUser("user-42");
        verify(queryCache).evictByPrefix(eq(CacheKeyGenerator.userPrefix("user-42")));
    }
}
