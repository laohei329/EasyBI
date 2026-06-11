package com.easybi.metadata.adapter.pool;

import java.sql.Connection;
import java.sql.SQLException;

/**
 * 包装 Hikari 借出的连接，close 时归还连接池。
 */
public class PooledConnection implements AutoCloseable {

    private final Connection connection;
    private final String sourceId;

    public PooledConnection(Connection connection, String sourceId) {
        this.connection = connection;
        this.sourceId = sourceId;
    }

    public Connection getConnection() {
        return connection;
    }

    public String getSourceId() {
        return sourceId;
    }

    @Override
    public void close() throws SQLException {
        if (connection != null && !connection.isClosed()) {
            connection.close();
        }
    }
}
