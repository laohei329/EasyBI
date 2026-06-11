package com.easybi.query;

import com.easybi.common.enums.DataSourceType;

/**
 * MySQL / PostgreSQL / Oracle / SQL Server 方言适配（标识符引号）。
 */
public class SQLDialectResolver {

    public String resolve(String sql, DataSourceType type) {
        return SqlDialectSupport.resolveIdentifiers(sql, type);
    }
}
