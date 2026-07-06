package com.easybi.query;

import com.easybi.common.exception.BizException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ChartSQLBuilderFilterTest {

    private final ChartSQLBuilder builder = new ChartSQLBuilder();
    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void appendsWhereForRuntimeFilter() throws Exception {
        var config = mapper.readTree("""
                {"dimensions":[{"field_name":"region","display_name":"region"}],
                 "measures":[{"field_name":"amount","aggregation":"sum","alias":"amount"}],
                 "filters":[{"field_name":"region","op":"eq","value":"华东"}]}
                """);
        String sql = builder.build("SELECT * FROM demo_orders", config, "bar", Set.of("region", "amount"));
        assertTrue(sql.contains("WHERE"));
        assertTrue(sql.contains("`region` = '华东'"));
    }

    @Test
    void appendsBetweenForDateRange() throws Exception {
        var config = mapper.readTree("""
                {"dimensions":[{"field_name":"order_date","display_name":"order_date"}],
                 "measures":[{"field_name":"amount","aggregation":"sum","alias":"amount"}],
                 "filters":[{"field_name":"order_date","op":"between","value":"2024-01-01","value_to":"2024-06-30"}]}
                """);
        String sql = builder.build("SELECT * FROM demo_orders", config, "line", Set.of("order_date", "amount"));
        assertTrue(sql.contains("`order_date` >= '2024-01-01'"));
        assertTrue(sql.contains("`order_date` <= '2024-06-30'"));
    }

    @Test
    void rejectsSqlInjectionInFilterFieldName() throws Exception {
        var config = mapper.readTree("""
                {"dimensions":[{"field_name":"region","display_name":"region"}],
                 "measures":[{"field_name":"amount","aggregation":"sum","alias":"amount"}],
                 "filters":[{"field_name":"region` = 'x' OR 1=1 --","op":"eq","value":"华东"}]}
                """);
        assertThrows(BizException.class, () -> builder.build(
                "SELECT * FROM demo_orders", config, "bar", Set.of("region", "amount")));
    }

    @Test
    void rejectsSqlInjectionInFilterValue() throws Exception {
        var config = mapper.readTree("""
                {"dimensions":[{"field_name":"region","display_name":"region"}],
                 "measures":[{"field_name":"amount","aggregation":"sum","alias":"amount"}],
                 "filters":[{"field_name":"region","op":"eq","value":"x' OR 1=1 --"}]}
                """);
        assertThrows(BizException.class, () -> builder.build(
                "SELECT * FROM demo_orders", config, "bar", Set.of("region", "amount")));
    }
}
