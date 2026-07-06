package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.exception.BizException;
import com.easybi.common.exception.DataSourceQueryException;
import com.easybi.metadata.adapter.AdapterFactory;
import com.easybi.metadata.adapter.model.*;
import com.easybi.metadata.adapter.pool.ConnectionPoolManager;
import com.easybi.server.cache.MetadataCacheService;
import com.easybi.server.dto.DataSourceRequest;
import com.easybi.server.dto.DataSourceResponse;
import com.easybi.server.entity.BiDataSource;
import com.easybi.server.entity.BiDataset;
import com.easybi.server.mapper.BiDataSourceMapper;
import com.easybi.server.mapper.BiDatasetMapper;
import com.easybi.server.config.TransactionPoolRefresh;
import com.easybi.server.audit.Audited;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.ResourceAccessService;
import com.easybi.server.security.UserContextService;
import com.easybi.server.service.query.QueryCacheInvalidator;
import com.easybi.server.service.query.QueryConcurrencyLimiter;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * 外部数据源 CRUD 与元数据浏览。
 */
@Service
public class DataSourceService {

    private final BiDataSourceMapper mapper;
    private final BiDatasetMapper datasetMapper;
    private final AdapterFactory adapterFactory;
    private final ConnectionPoolManager poolManager;
    private final DataSourceConfigHelper configHelper;
    private final ObjectMapper objectMapper;
    private final MetadataCacheService metadataCache;
    private final UserContextService userContextService;
    private final ResourceAccessService resourceAccessService;
    private final QueryConcurrencyLimiter queryConcurrencyLimiter;
    private final QueryCacheInvalidator queryCacheInvalidator;

    public DataSourceService(BiDataSourceMapper mapper,
                             BiDatasetMapper datasetMapper,
                             AdapterFactory adapterFactory,
                             ConnectionPoolManager poolManager,
                             DataSourceConfigHelper configHelper,
                             ObjectMapper objectMapper,
                             MetadataCacheService metadataCache,
                             UserContextService userContextService,
                             ResourceAccessService resourceAccessService,
                             QueryConcurrencyLimiter queryConcurrencyLimiter,
                             QueryCacheInvalidator queryCacheInvalidator) {
        this.mapper = mapper;
        this.datasetMapper = datasetMapper;
        this.adapterFactory = adapterFactory;
        this.poolManager = poolManager;
        this.configHelper = configHelper;
        this.objectMapper = objectMapper;
        this.metadataCache = metadataCache;
        this.userContextService = userContextService;
        this.resourceAccessService = resourceAccessService;
        this.queryConcurrencyLimiter = queryConcurrencyLimiter;
        this.queryCacheInvalidator = queryCacheInvalidator;
    }

    public List<DataSourceResponse> list() {
        return mapper.selectList(activeWrapper().orderByDesc(BiDataSource::getCreatedAt))
                .stream()
                .filter(d -> resourceAccessService.canDataSourceView(d.getId()))
                .map(this::toResponse)
                .toList();
    }

    public DataSourceResponse getById(String id) {
        BiDataSource entity = requireActive(id);
        resourceAccessService.requireDataSourceView(id);
        return toResponse(entity);
    }

    @Transactional
    @Audited(action = "datasource.create", resourceType = "datasource", resourceId = "#result.id()")
    public DataSourceResponse create(DataSourceRequest request) {
        BiDataSource entity = new BiDataSource();
        entity.setId(UUID.randomUUID().toString());
        entity.setName(request.name());
        entity.setSourceType(request.sourceType());
        entity.setConfig(configHelper.toStoredJson(request.sourceType(), request.config()));
        entity.setPoolConfig(buildPoolConfig(request.maxPoolSize(), request.queryTimeoutMs()));
        entity.setStatus("active");
        entity.setCreatedBy(currentUserId());
        entity.setCreatedAt(LocalDateTime.now());
        entity.setUpdatedAt(LocalDateTime.now());
        mapper.insert(entity);
        String sourceId = entity.getId();
        ConnectionConfig poolConfig = connectionConfig(entity);
        PoolSettings pool = parsePool(entity.getPoolConfig());
        TransactionPoolRefresh.afterCommit(() -> {
            poolManager.refreshPool(sourceId, poolConfig);
            queryConcurrencyLimiter.syncSourceLimit(sourceId, pool.maxPoolSize());
        });
        return toResponse(entity);
    }

    @Transactional
    @Audited(action = "datasource.update", resourceType = "datasource", resourceId = "#id")
    public DataSourceResponse update(String id, DataSourceRequest request) {
        BiDataSource entity = requireActive(id);
        resourceAccessService.requireDataSourceEdit(id);
        entity.setName(request.name());
        entity.setSourceType(request.sourceType());
        entity.setConfig(configHelper.mergeStoredJson(request.sourceType(), entity.getConfig(), request.config()));
        entity.setPoolConfig(buildPoolConfig(request.maxPoolSize(), request.queryTimeoutMs()));
        entity.setUpdatedAt(LocalDateTime.now());
        mapper.updateById(entity);
        metadataCache.evictDataSource(id);
        evictQueryCacheForSource(id);
        ConnectionConfig poolConfig = connectionConfig(entity);
        PoolSettings pool = parsePool(entity.getPoolConfig());
        TransactionPoolRefresh.afterCommit(() -> {
            poolManager.refreshPool(id, poolConfig);
            queryConcurrencyLimiter.syncSourceLimit(id, pool.maxPoolSize());
        });
        return toResponse(entity);
    }

    @Transactional
    @Audited(action = "datasource.delete", resourceType = "datasource", resourceId = "#id")
    public void delete(String id) {
        BiDataSource entity = requireActive(id);
        resourceAccessService.requireDataSourceManage(id);
        entity.setDeletedAt(LocalDateTime.now());
        entity.setStatus("deleted");
        mapper.updateById(entity);
        metadataCache.evictDataSource(id);
        evictQueryCacheForSource(id);
        TransactionPoolRefresh.afterCommit(() -> poolManager.evictPool(id));
    }

    public ConnectionTestResult testConnection(DataSourceRequest request) {
        ConnectionConfig config = configHelper.toConnectionConfig(
                request.sourceType(),
                configHelper.toStoredJson(request.sourceType(), request.config()),
                request.maxPoolSize(),
                request.queryTimeoutMs());
        return adapterFactory.getAdapter(config.sourceType()).testConnection(config);
    }

    public ConnectionTestResult testExisting(String id) {
        BiDataSource entity = requireActive(id);
        resourceAccessService.requireDataSourceView(id);
        return adapterFactory.getAdapter(entity.getSourceType())
                .testConnection(connectionConfig(entity));
    }

    public List<SchemaVO> listSchemas(String id) {
        BiDataSource entity = requireActive(id);
        resourceAccessService.requireDataSourceView(id);
        String key = id + ":schemas";
        try {
            return metadataCache.get(key, () -> adapterFactory.getAdapter(entity.getSourceType())
                    .fetchSchemas(connectionConfig(entity)));
        } catch (DataSourceQueryException e) {
            throw new BizException(502, com.easybi.server.config.ApiErrorSanitizer.sanitize(e.getMessage()));
        }
    }

    public List<TableVO> listTables(String id, String schema) {
        BiDataSource entity = requireActive(id);
        resourceAccessService.requireDataSourceView(id);
        String key = id + ":tables:" + schema;
        return metadataCache.get(key, () -> adapterFactory.getAdapter(entity.getSourceType())
                .fetchTables(connectionConfig(entity), schema));
    }

    public List<ColumnVO> listColumns(String id, String schema, String table) {
        BiDataSource entity = requireActive(id);
        resourceAccessService.requireDataSourceView(id);
        String key = id + ":columns:" + schema + ":" + table;
        return metadataCache.get(key, () -> adapterFactory.getAdapter(entity.getSourceType())
                .fetchColumns(connectionConfig(entity), schema, table));
    }

    private void evictQueryCacheForSource(String sourceId) {
        List<String> datasetIds = datasetMapper.selectList(
                        new LambdaQueryWrapper<BiDataset>().eq(BiDataset::getSourceId, sourceId))
                .stream()
                .map(BiDataset::getId)
                .filter(id -> id != null && !id.isBlank())
                .toList();
        queryCacheInvalidator.evictAfterDataSourceMutation(datasetIds);
    }

    private BiDataSource requireActive(String id) {
        BiDataSource entity = mapper.selectOne(activeWrapper().eq(BiDataSource::getId, id));
        if (entity == null) {
            throw new BizException(404, "Data source not found");
        }
        return entity;
    }

    private LambdaQueryWrapper<BiDataSource> activeWrapper() {
        return new LambdaQueryWrapper<BiDataSource>()
                .isNull(BiDataSource::getDeletedAt);
    }

    private ConnectionConfig connectionConfig(BiDataSource entity) {
        PoolSettings pool = parsePool(entity.getPoolConfig());
        return configHelper.toConnectionConfig(
                entity.getSourceType(), entity.getConfig(), pool.maxPoolSize(), pool.queryTimeoutMs());
    }

    private DataSourceResponse toResponse(BiDataSource entity) {
        PoolSettings pool = parsePool(entity.getPoolConfig());
        return new DataSourceResponse(
                entity.getId(),
                entity.getName(),
                entity.getSourceType(),
                entity.getStatus(),
                configHelper.toPublicDto(entity.getSourceType(), entity.getConfig()),
                pool.maxPoolSize(),
                pool.queryTimeoutMs(),
                entity.getCreatedAt(),
                entity.getUpdatedAt(),
                resourceAccessService.canDataSourceEdit(entity.getId()),
                resourceAccessService.canDataSourceManage(entity.getId()));
    }

    private String buildPoolConfig(Integer maxPoolSize, Integer queryTimeoutMs) {
        ObjectNode node = objectMapper.createObjectNode();
        node.put("maxPoolSize", maxPoolSize != null ? maxPoolSize : 10);
        node.put("queryTimeoutMs", queryTimeoutMs != null ? queryTimeoutMs : 30_000);
        return node.toString();
    }

    private PoolSettings parsePool(String poolConfig) {
        try {
            var node = objectMapper.readTree(poolConfig != null ? poolConfig : "{}");
            return new PoolSettings(
                    node.has("maxPoolSize") ? node.get("maxPoolSize").asInt() : 10,
                    node.has("queryTimeoutMs") ? node.get("queryTimeoutMs").asInt() : 30_000);
        } catch (Exception e) {
            return new PoolSettings(10, 30_000);
        }
    }

    private String currentUserId() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof EasyBiUserDetails details) {
            return details.getUserId();
        }
        return null;
    }

    private record PoolSettings(int maxPoolSize, int queryTimeoutMs) {
    }
}
