package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import com.easybi.common.enums.DataSourceType;
import com.easybi.metadata.adapter.model.ConnectionConfig;
import com.easybi.metadata.adapter.AdapterFactory;
import com.easybi.metadata.adapter.pool.ConnectionPoolManager;
import com.easybi.server.cache.MetadataCacheService;
import com.easybi.server.dto.DataSourceConfigDto;
import com.easybi.server.dto.DataSourceRequest;
import com.easybi.server.entity.BiDataSource;
import com.easybi.server.entity.BiDataset;
import com.easybi.server.mapper.BiDataSourceMapper;
import com.easybi.server.mapper.BiDatasetMapper;
import com.easybi.server.security.ResourceAccessService;
import com.easybi.server.security.UserContextService;
import com.easybi.server.service.query.QueryCacheInvalidator;
import com.easybi.server.service.query.QueryConcurrencyLimiter;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DataSourceServiceTest {

    @Mock
    BiDataSourceMapper mapper;
    @Mock
    BiDatasetMapper datasetMapper;
    @Mock
    AdapterFactory adapterFactory;
    @Mock
    ConnectionPoolManager poolManager;
    @Mock
    DataSourceConfigHelper configHelper;
    @Mock
    MetadataCacheService metadataCache;
    @Mock
    UserContextService userContextService;
    @Mock
    ResourceAccessService resourceAccessService;
    @Mock
    QueryConcurrencyLimiter queryConcurrencyLimiter;
    @Mock
    QueryCacheInvalidator queryCacheInvalidator;

    private DataSourceService service;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @BeforeAll
    static void initMybatisPlusEntityCache() {
        var cfg = new MybatisConfiguration();
        var assistant = new MapperBuilderAssistant(cfg, "");
        TableInfoHelper.initTableInfo(assistant, BiDataSource.class);
        TableInfoHelper.initTableInfo(assistant, BiDataset.class);
    }

    @BeforeEach
    void setUp() {
        service = new DataSourceService(
                mapper,
                datasetMapper,
                adapterFactory,
                poolManager,
                configHelper,
                objectMapper,
                metadataCache,
                userContextService,
                resourceAccessService,
                queryConcurrencyLimiter,
                queryCacheInvalidator);
    }

    @Test
    void create_persistsDataSourceEntity() {
        when(configHelper.toStoredJson(any(), any())).thenReturn("{\"host\":\"127.0.0.1\"}");
        when(configHelper.toConnectionConfig(eq("mysql"), any(), eq(10), eq(30_000)))
                .thenReturn(new ConnectionConfig(
                        DataSourceType.MYSQL, "127.0.0.1", 3306, "demo", "root", "secret", "demo",
                        10, 30_000, null, null, null));
        DataSourceRequest request = new DataSourceRequest(
                "Demo",
                "mysql",
                new DataSourceConfigDto("127.0.0.1", 3306, "demo", "root", "secret", "demo", null, null, null),
                10,
                30_000);

        service.create(request);

        ArgumentCaptor<BiDataSource> captor = ArgumentCaptor.forClass(BiDataSource.class);
        verify(mapper).insert(captor.capture());
        BiDataSource saved = captor.getValue();
        assertEquals("mysql", saved.getSourceType());
        assertNotNull(saved.getId());
    }

    @Test
    void delete_softDeletesActiveSource() {
        BiDataSource entity = new BiDataSource();
        entity.setId("ds-1");
        entity.setStatus("active");
        when(mapper.selectOne(any(LambdaQueryWrapper.class))).thenReturn(entity);
        when(datasetMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of());

        service.delete("ds-1");

        ArgumentCaptor<BiDataSource> captor = ArgumentCaptor.forClass(BiDataSource.class);
        verify(mapper).updateById(captor.capture());
        assertEquals("deleted", captor.getValue().getStatus());
        assertNotNull(captor.getValue().getDeletedAt());
        verify(metadataCache).evictDataSource("ds-1");
        verify(queryCacheInvalidator).evictAfterDataSourceMutation(List.of());
    }
}
