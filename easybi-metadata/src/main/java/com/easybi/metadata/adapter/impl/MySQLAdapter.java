package com.easybi.metadata.adapter.impl;

import com.easybi.common.enums.DataSourceType;
import com.easybi.metadata.adapter.AbstractJdbcAdapter;

/** MySQL 外部数据源适配器（元数据走 JDBC DatabaseMetaData）。 */
public class MySQLAdapter extends AbstractJdbcAdapter {

    @Override
    public DataSourceType getType() {
        return DataSourceType.MYSQL;
    }
}
