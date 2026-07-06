package com.easybi.server.config;

import com.easybi.metadata.adapter.AdapterFactory;
import com.easybi.metadata.adapter.pool.ConnectionPoolManager;
import com.easybi.query.cache.NoOpQueryCache;
import com.easybi.query.cache.NoOpQueryCacheCoherency;
import com.easybi.query.cache.QueryCache;
import com.easybi.query.cache.QueryCacheCoherency;
import com.easybi.query.BaseSqlResolver;
import com.easybi.query.ChartSQLBuilder;
import com.easybi.query.PermissionGuard;
import com.easybi.query.QueryEngine;
import com.easybi.query.SQLDialectResolver;
import com.easybi.query.SemanticResolver;
import com.easybi.server.cache.RedisQueryCache;
import com.easybi.server.cache.QueryCacheCoherencyService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.core.StringRedisTemplate;

/**
 * 装配 metadata/query 纯 Java 组件（无 Spring 注解扫描）。
 */
@Configuration
public class CoreBeansConfiguration {

    @Bean
    SemanticResolver semanticResolver() {
        return new SemanticResolver();
    }

    @Bean
    ChartSQLBuilder chartSQLBuilder() {
        return new ChartSQLBuilder();
    }

    @Bean
    SQLDialectResolver sqlDialectResolver() {
        return new SQLDialectResolver();
    }

    @Bean
    PermissionGuard permissionGuard() {
        return new PermissionGuard();
    }

    @Bean
    AdapterFactory adapterFactory() {
        return new AdapterFactory();
    }

    @Bean
    ConnectionPoolManager connectionPoolManager() {
        return new ConnectionPoolManager();
    }

    @Bean
    QueryCacheCoherency queryCacheCoherency(ObjectProvider<StringRedisTemplate> redisProvider) {
        return new QueryCacheCoherencyService(redisProvider.getIfAvailable());
    }

    @Bean
    QueryCache queryCache(ObjectProvider<StringRedisTemplate> redisProvider, ObjectMapper objectMapper) {
        StringRedisTemplate redis = redisProvider.getIfAvailable();
        if (redis == null) {
            return NoOpQueryCache.INSTANCE;
        }
        return new RedisQueryCache(redis, objectMapper);
    }

    @Bean
    BaseSqlResolver baseSqlResolver(SemanticResolver semanticResolver,
                                    com.easybi.server.service.CalculatedFieldEnricher enricher) {
        return new BaseSqlResolver(semanticResolver, enricher);
    }

    @Bean
    QueryEngine queryEngine(BaseSqlResolver baseSqlResolver,
                            ChartSQLBuilder sqlBuilder,
                            SQLDialectResolver dialectResolver,
                            PermissionGuard permissionGuard,
                            AdapterFactory adapterFactory,
                            ConnectionPoolManager poolManager,
                            QueryCache queryCache,
                            QueryCacheCoherency cacheCoherency,
                            ObjectMapper objectMapper) {
        return new QueryEngine(
                baseSqlResolver,
                sqlBuilder,
                dialectResolver,
                permissionGuard,
                adapterFactory,
                poolManager,
                queryCache,
                cacheCoherency != null ? cacheCoherency : NoOpQueryCacheCoherency.INSTANCE,
                objectMapper);
    }
}
