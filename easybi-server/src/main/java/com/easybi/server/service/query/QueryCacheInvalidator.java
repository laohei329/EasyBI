package com.easybi.server.service.query;

import com.easybi.query.cache.CacheKeyGenerator;
import com.easybi.query.cache.QueryCache;
import com.easybi.query.cache.QueryCacheCoherency;
import com.easybi.server.dto.ChartDto;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * 查询 L2 缓存失效（按 dataset 前缀）。
 */
@Component
public class QueryCacheInvalidator {

    private final QueryCache queryCache;
    private final QueryCacheCoherency cacheCoherency;

    public QueryCacheInvalidator(QueryCache queryCache, QueryCacheCoherency cacheCoherency) {
        this.queryCache = queryCache;
        this.cacheCoherency = cacheCoherency;
    }

    public void evictDataset(String datasetId) {
        if (datasetId == null || datasetId.isBlank()) {
            return;
        }
        cacheCoherency.bumpDataset(datasetId);
        queryCache.evictByPrefix(CacheKeyGenerator.datasetPrefix(datasetId));
    }

    /** 仪表盘保存/布局变更/回滚后：按涉及 dataset 失效，并全局 sweep（覆盖已删图表/数据集）。 */
    public void evictAfterDashboardMutation(Collection<String> datasetIds) {
        evictDatasets(datasetIds);
        cacheCoherency.bumpGlobal();
        queryCache.evictByPrefix(CacheKeyGenerator.queryPrefix());
    }

    public void evictAfterDashboardMutation(List<ChartDto> charts) {
        if (charts == null || charts.isEmpty()) {
            cacheCoherency.bumpGlobal();
            queryCache.evictByPrefix(CacheKeyGenerator.queryPrefix());
            return;
        }
        Set<String> datasetIds = new LinkedHashSet<>();
        for (ChartDto chart : charts) {
            if (chart.datasetId() != null && !chart.datasetId().isBlank()) {
                datasetIds.add(chart.datasetId());
            }
        }
        evictDatasets(datasetIds);
        cacheCoherency.bumpGlobal();
        queryCache.evictByPrefix(CacheKeyGenerator.queryPrefix());
    }

    private void evictDatasets(Collection<String> datasetIds) {
        if (datasetIds == null) {
            return;
        }
        for (String datasetId : datasetIds) {
            evictDataset(datasetId);
        }
    }

    /** 数据源变更后：失效该 source 下所有 dataset 的查询缓存并全局 sweep。 */
    public void evictAfterDataSourceMutation(Collection<String> datasetIds) {
        evictDatasets(datasetIds);
        cacheCoherency.bumpGlobal();
        queryCache.evictByPrefix(CacheKeyGenerator.queryPrefix());
    }

    /** 用户角色/行级策略变更后失效该用户的查询缓存。 */
    public void evictByUser(String userId) {
        if (userId == null || userId.isBlank()) {
            return;
        }
        cacheCoherency.bumpUser(userId);
        queryCache.evictByPrefix(CacheKeyGenerator.userPrefix(userId));
    }
}
