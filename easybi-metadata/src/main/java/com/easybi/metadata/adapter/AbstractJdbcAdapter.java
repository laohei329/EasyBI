package com.easybi.metadata.adapter;

import com.easybi.common.exception.DataSourceQueryException;
import com.easybi.metadata.adapter.model.*;
import com.easybi.metadata.adapter.pool.PooledConnection;

import java.sql.*;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * JDBC 适配器公共逻辑：连接测试、元数据、只读查询。
 */
public abstract class AbstractJdbcAdapter implements DataSourceAdapter {

    @Override
    public List<SchemaVO> fetchSchemas(ConnectionConfig config) {
        try (Connection conn = open(config)) {
            return JdbcMetadataSupport.fetchSchemas(conn);
        } catch (SQLException e) {
            throw new DataSourceQueryException("Failed to fetch schemas", e);
        }
    }

    @Override
    public List<TableVO> fetchTables(ConnectionConfig config, String schema) {
        try (Connection conn = open(config)) {
            return JdbcMetadataSupport.fetchTables(conn, schema);
        } catch (SQLException e) {
            throw new DataSourceQueryException("Failed to fetch tables for schema: " + schema, e);
        }
    }

    @Override
    public List<ColumnVO> fetchColumns(ConnectionConfig config, String schema, String table) {
        try (Connection conn = open(config)) {
            return JdbcMetadataSupport.fetchColumns(conn, schema, table);
        } catch (SQLException e) {
            throw new DataSourceQueryException("Failed to fetch columns for " + schema + "." + table, e);
        }
    }

    @Override
    public ConnectionTestResult testConnection(ConnectionConfig config) {
        long start = System.currentTimeMillis();
        try (Connection conn = DriverManager.getConnection(config.jdbcUrl(), config.username(), config.password())) {
            conn.isValid(5);
            return ConnectionTestResult.ok(System.currentTimeMillis() - start);
        } catch (SQLException e) {
            return ConnectionTestResult.fail("Connection failed: " + e.getMessage());
        }
    }

    @Override
    public QueryResult executeQuery(PooledConnection pooled, String sql, QueryOptions options) {
        long start = System.currentTimeMillis();
        try {
            Connection conn = pooled.getConnection();
            try (Statement stmt = conn.createStatement()) {
                stmt.setQueryTimeout(options.timeoutMs() / 1000);
                stmt.setMaxRows(options.maxRows());
                try (ResultSet rs = stmt.executeQuery(sql)) {
                    ResultSetMetaData meta = rs.getMetaData();
                    int colCount = meta.getColumnCount();
                    List<String> columns = new ArrayList<>(colCount);
                    for (int i = 1; i <= colCount; i++) {
                        columns.add(meta.getColumnLabel(i));
                    }
                    List<Map<String, Object>> rows = new ArrayList<>();
                    while (rs.next() && rows.size() < options.maxRows()) {
                        Map<String, Object> row = new LinkedHashMap<>();
                        for (int i = 1; i <= colCount; i++) {
                            row.put(columns.get(i - 1), rs.getObject(i));
                        }
                        rows.add(row);
                    }
                    return new QueryResult(columns, rows, System.currentTimeMillis() - start);
                }
            }
        } catch (SQLException e) {
            throw new DataSourceQueryException("Query execution failed", e);
        }
    }

    protected Connection open(ConnectionConfig config) throws SQLException {
        return DriverManager.getConnection(config.jdbcUrl(), config.username(), config.password());
    }
}
