package com.easybi.metadata.adapter.impl;

import com.easybi.common.enums.DataSourceType;
import com.easybi.metadata.adapter.AbstractJdbcAdapter;

/** SQL Server 外部数据源适配器。 */
public class SqlServerAdapter extends AbstractJdbcAdapter {

    @Override
    public DataSourceType getType() {
        return DataSourceType.SQLSERVER;
    }
}
