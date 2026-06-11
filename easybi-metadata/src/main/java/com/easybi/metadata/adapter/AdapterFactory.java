package com.easybi.metadata.adapter;

import com.easybi.common.enums.DataSourceType;
import com.easybi.common.exception.BizException;
import com.easybi.metadata.adapter.impl.GenericJdbcAdapter;
import com.easybi.metadata.adapter.impl.MySQLAdapter;
import com.easybi.metadata.adapter.impl.OracleAdapter;
import com.easybi.metadata.adapter.impl.PostgreSQLAdapter;
import com.easybi.metadata.adapter.impl.SqlServerAdapter;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * 数据源适配器工厂（architecture §8.2）。
 */
public class AdapterFactory {

    private final Map<DataSourceType, DataSourceAdapter> adapterMap;

    public AdapterFactory() {
        List<DataSourceAdapter> adapters = List.of(
                new MySQLAdapter(),
                new PostgreSQLAdapter(),
                new OracleAdapter(),
                new SqlServerAdapter(),
                new GenericJdbcAdapter());
        this.adapterMap = adapters.stream()
                .collect(Collectors.toMap(DataSourceAdapter::getType, Function.identity()));
    }

    public DataSourceAdapter getAdapter(DataSourceType type) {
        DataSourceAdapter adapter = adapterMap.get(type);
        if (adapter == null) {
            throw new BizException(400, "Unsupported data source type: " + type);
        }
        return adapter;
    }

    public DataSourceAdapter getAdapter(String sourceTypeCode) {
        return getAdapter(DataSourceType.fromCode(sourceTypeCode));
    }
}
