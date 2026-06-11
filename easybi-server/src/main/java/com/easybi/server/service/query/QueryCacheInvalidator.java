package com.easybi.server.service.query;

import com.easybi.query.cache.CacheKeyGenerator;
import com.easybi.query.cache.QueryCache;
import com.easybi.server.dto.ChartDto;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.List;

/**
 * 查询 L2 缓存失效（按 tenant / dataset 前缀）。
 */
@Component
public class QueryCacheInvalidator {

    private final QueryCache queryCache;

    public QueryCacheInvalidator(QueryCache queryCache) {
        this.queryCache = queryCache;
    }

    public void evictDataset(String tenantId, String datasetId) {
        if (tenantId == null || tenantId.isBlank() || datasetId == null || datasetId.isBlank()) {
            return;
        }
        queryCache.evictByPrefix(CacheKeyGenerator.datasetPrefix(tenantId, datasetId));
    }

    public void evictTenant(String tenantId) {
        if (tenantId == null || tenantId.isBlank()) {
            return;
        }
        queryCache.evictByPrefix(CacheKeyGenerator.tenantPrefix(tenantId));
    }

    /** 仪表盘保存/布局变更/回滚后：租户级失效（覆盖已删图表/数据集，避免重复 dataset+tenant 双扫）。 */
    public void evictAfterDashboardMutation(String tenantId, Collection<String> datasetIds) {
        evictTenant(tenantId);
    }

    public void evictAfterDashboardMutation(String tenantId, List<ChartDto> charts) {
        evictTenant(tenantId);
    }
}
