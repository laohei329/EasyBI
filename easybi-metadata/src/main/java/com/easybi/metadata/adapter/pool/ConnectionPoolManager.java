package com.easybi.metadata.adapter.pool;

import com.easybi.metadata.adapter.model.ConnectionConfig;
import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;

import java.sql.SQLException;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 按 sourceId 维护独立 HikariCP 连接池（architecture §2.2）。
 */
public class ConnectionPoolManager {

    private final ConcurrentHashMap<String, HikariDataSource> pools = new ConcurrentHashMap<>();

    public PooledConnection borrow(String sourceId, ConnectionConfig config) {
        HikariDataSource ds = pools.computeIfAbsent(sourceId, id -> createPool(config));
        try {
            return new PooledConnection(ds.getConnection(), sourceId);
        } catch (SQLException e) {
            throw new com.easybi.common.exception.DataSourceQueryException("Failed to borrow connection", e);
        }
    }

    public synchronized void evictPool(String sourceId) {
        HikariDataSource removed = pools.remove(sourceId);
        if (removed != null) {
            removed.close();
        }
    }

    public synchronized void refreshPool(String sourceId, ConnectionConfig config) {
        evictPool(sourceId);
        pools.computeIfAbsent(sourceId, id -> createPool(config));
    }

    private HikariDataSource createPool(ConnectionConfig config) {
        HikariConfig hc = new HikariConfig();
        hc.setJdbcUrl(config.jdbcUrl());
        hc.setUsername(config.username());
        hc.setPassword(config.password());
        hc.setDriverClassName(config.driverClassName());
        hc.setMaximumPoolSize(config.effectiveMaxPoolSize());
        hc.setConnectionTimeout(10_000);
        hc.setValidationTimeout(3_000);
        hc.setReadOnly(true);
        hc.setPoolName("easybi-" + config.sourceType().getCode());
        return new HikariDataSource(hc);
    }
}
