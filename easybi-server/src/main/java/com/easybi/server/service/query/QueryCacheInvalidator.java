package com.easybi.server.service.query;

import com.easybi.query.cache.CacheKeyGenerator;
import com.easybi.query.cache.QueryCache;
import com.easybi.server.dto.ChartDto;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.List;

/**
 * 查询 L2 缓存失效（按 dataset 前缀）。
 */
@Component
public class QueryCacheInvalidator {

    private final QueryCache queryCache;

    public QueryCacheInvalidator(QueryCache queryCache) {
        this.queryCache = queryCache;
    }

    public void evictDataset(String datasetId) {
        if (datasetId == null || datasetId.isBlank()) {
            return;
        }
        queryCache.evictByPrefix(CacheKeyGenerator.datasetPrefix(datasetId));
    }

    /** 仪表盘保存/布局变更/回滚后：全局查询缓存失效（覆盖已删图表/数据集）。 */
    public void evictAfterDashboardMutation(Collection<String> datasetIds) {
        queryCache.evictByPrefix(CacheKeyGenerator.queryPrefix());
    }

    public void evictAfterDashboardMutation(List<ChartDto> charts) {
        queryCache.evictByPrefix(CacheKeyGenerator.queryPrefix());
    }
}
