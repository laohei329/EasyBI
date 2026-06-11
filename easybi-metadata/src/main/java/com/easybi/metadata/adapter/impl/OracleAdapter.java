package com.easybi.metadata.adapter.impl;

import com.easybi.common.enums.DataSourceType;
import com.easybi.metadata.adapter.AbstractJdbcAdapter;

/** Oracle 外部数据源适配器。 */
public class OracleAdapter extends AbstractJdbcAdapter {

    @Override
    public DataSourceType getType() {
        return DataSourceType.ORACLE;
    }
}
