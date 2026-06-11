package com.easybi.metadata.adapter;

import com.easybi.common.enums.DataSourceType;
import com.easybi.metadata.adapter.model.*;
import com.easybi.metadata.adapter.pool.PooledConnection;

import java.util.List;

/**
 * 外部数据源适配器（architecture §2.1）。
 */
public interface DataSourceAdapter {

    DataSourceType getType();

    ConnectionTestResult testConnection(ConnectionConfig config);

    List<SchemaVO> fetchSchemas(ConnectionConfig config);

    List<TableVO> fetchTables(ConnectionConfig config, String schema);

    List<ColumnVO> fetchColumns(ConnectionConfig config, String schema, String table);

    QueryResult executeQuery(PooledConnection conn, String sql, QueryOptions options);
}
