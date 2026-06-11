package com.easybi.query;

import com.easybi.common.exception.BizException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ChartConfigSanitizerTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void allowsWhitelistedField() throws Exception {
        var config = mapper.readTree("""
                {"dimensions":[{"field_name":"region"}],
                 "measures":[{"field_name":"amount","aggregation":"sum"}]}
                """);
        assertDoesNotThrow(() -> ChartConfigSanitizer.validate(config, "bar", Set.of("region", "amount")));
    }

    @Test
    void rejectsSqlInjectionInFieldName() throws Exception {
        var config = mapper.readTree("""
                {"dimensions":[{"field_name":"region;drop"}],
                 "measures":[{"field_name":"amount","aggregation":"sum"}]}
                """);
        assertThrows(BizException.class,
                () -> ChartConfigSanitizer.validate(config, "bar", Set.of("region", "amount")));
    }

    @Test
    void rejectsFieldNotInWhitelist() throws Exception {
        var config = mapper.readTree("""
                {"dimensions":[{"field_name":"region"}],
                 "measures":[{"field_name":"amount","aggregation":"sum"}]}
                """);
        assertThrows(BizException.class,
                () -> ChartConfigSanitizer.validate(config, "bar", Set.of("region")));
    }

    @Test
    void allowsRadarAndComboTypes() throws Exception {
        var config = mapper.readTree("""
                {"dimensions":[{"field_name":"region"}],
                 "measures":[{"field_name":"amount","aggregation":"sum"}]}
                """);
        var allowed = Set.of("region", "amount");
        assertDoesNotThrow(() -> ChartConfigSanitizer.validate(config, "radar", allowed));
        assertDoesNotThrow(() -> ChartConfigSanitizer.validate(config, "funnel", allowed));
        var comboConfig = mapper.readTree("""
                {"dimensions":[{"field_name":"region"}],
                 "measures":[{"field_name":"amount","aggregation":"sum"},
                             {"field_name":"amount","aggregation":"count"}]}
                """);
        assertDoesNotThrow(() -> ChartConfigSanitizer.validate(comboConfig, "combo", allowed));
        var kpiConfig = mapper.readTree("""
                {"measures":[{"field_name":"amount","aggregation":"sum"}]}
                """);
        assertDoesNotThrow(() -> ChartConfigSanitizer.validate(kpiConfig, "gauge", allowed));
        assertDoesNotThrow(() -> ChartConfigSanitizer.validate(kpiConfig, "progress", allowed));
        assertDoesNotThrow(() -> ChartConfigSanitizer.validate(config, "group_table", allowed));
    }

    @Test
    void rejectsHeatmapMissingSeries() throws Exception {
        var config = mapper.readTree("""
                {"dimensions":[{"field_name":"region"}],
                 "measures":[{"field_name":"amount","aggregation":"sum"}]}
                """);
        assertThrows(BizException.class,
                () -> ChartConfigSanitizer.validate(config, "heatmap", Set.of("region", "amount")));
    }

    @Test
    void rejectsKpiCompareWithoutDateField() throws Exception {
        var config = mapper.readTree("""
                {"measures":[{"field_name":"amount","aggregation":"sum"}],
                 "kpiCompare":{"enabled":true,"type":"yoy"}}
                """);
        assertThrows(BizException.class,
                () -> ChartConfigSanitizer.validate(config, "kpi", Set.of("amount", "order_date")));
    }
}
