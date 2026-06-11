package com.easybi.server.service.query;

import com.easybi.query.cache.CacheKeyGenerator;
import com.easybi.query.cache.QueryCache;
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

    @InjectMocks
    QueryCacheInvalidator invalidator;

    @Test
    void evictAfterDashboardMutation_evictsTenantOnly() {
        invalidator.evictAfterDashboardMutation(
                "tenant-a",
                List.of(
                        new ChartDto("c1", "w1", "ds-1", "bar", "t1", null),
                        new ChartDto("c2", "w2", "ds-1", "line", "t2", null),
                        new ChartDto("c3", "w3", "ds-2", "table", "t3", null)));

        verify(queryCache).evictByPrefix(CacheKeyGenerator.tenantPrefix("tenant-a"));
        verifyNoMoreInteractions(queryCache);
    }

    @Test
    void evictDataset_usesDatasetPrefix() {
        invalidator.evictDataset("tenant-a", "ds-9");
        verify(queryCache).evictByPrefix(eq(CacheKeyGenerator.datasetPrefix("tenant-a", "ds-9")));
    }
}
