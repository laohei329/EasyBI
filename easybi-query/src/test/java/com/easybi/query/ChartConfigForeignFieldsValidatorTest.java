package com.easybi.query;

import com.easybi.common.exception.BizException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ChartConfigForeignFieldsValidatorTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void rejectsBarStyleOnLine() throws Exception {
        var config = mapper.readTree("""
                {"chartType":"line",
                 "dimensions":[{"field_name":"region"}],
                 "measures":[{"field_name":"amount","aggregation":"sum"}],
                 "barStyle":{"orientation":"horizontal"}}
                """);
        List<String> issues = ChartConfigForeignFieldsValidator.collectIssues(config, "line");
        assertTrue(issues.stream().anyMatch(m -> m.contains("barStyle")));
        assertThrows(BizException.class, () -> ChartConfigForeignFieldsValidator.validate(config, "line"));
    }

    @Test
    void rejectsPivotRowsOnBar() throws Exception {
        var config = mapper.readTree("""
                {"chartType":"bar",
                 "dimensions":[{"field_name":"x"}],
                 "measures":[{"field_name":"m","aggregation":"sum"}],
                 "rows":[{"field_name":"r"}]}
                """);
        List<String> issues = ChartConfigForeignFieldsValidator.collectIssues(config, "bar");
        assertTrue(issues.stream().anyMatch(m -> m.contains("rows")));
    }

    @Test
    void allowsBarStyleOnBar() throws Exception {
        var config = mapper.readTree("""
                {"chartType":"bar",
                 "dimensions":[{"field_name":"x"}],
                 "measures":[{"field_name":"m","aggregation":"sum"}],
                 "barStyle":{"orientation":"horizontal"}}
                """);
        assertTrue(ChartConfigForeignFieldsValidator.collectIssues(config, "bar").isEmpty());
    }

    @Test
    void rejectsFormatRulesOnKpi() throws Exception {
        var config = mapper.readTree("""
                {"chartType":"kpi",
                 "measures":[{"field_name":"sales","aggregation":"sum"}],
                 "formatRules":[{"target":"series","op":"gt","value":1}]}
                """);
        List<String> issues = ChartConfigForeignFieldsValidator.collectIssues(config, "kpi");
        assertEquals(1, issues.size());
        assertTrue(issues.get(0).contains("条件格式"));
    }
}
