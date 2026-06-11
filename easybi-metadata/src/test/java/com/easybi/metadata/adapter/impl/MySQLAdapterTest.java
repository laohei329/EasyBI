package com.easybi.metadata.adapter.impl;

import com.easybi.common.enums.DataSourceType;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class MySQLAdapterTest {

    @Test
    void reportsMysqlType() {
        assertEquals(DataSourceType.MYSQL, new MySQLAdapter().getType());
    }
}
