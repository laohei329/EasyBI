package com.easybi.metadata.adapter.impl;

import com.easybi.common.enums.DataSourceType;
import com.easybi.metadata.adapter.AbstractJdbcAdapter;

/**
 * 通用 JDBC 数据源（自定义 URL + 驱动类名）。
 */
public class GenericJdbcAdapter extends AbstractJdbcAdapter {

    @Override
    public DataSourceType getType() {
        return DataSourceType.JDBC;
    }
}
