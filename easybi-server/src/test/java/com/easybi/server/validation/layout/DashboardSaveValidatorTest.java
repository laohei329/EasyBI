package com.easybi.server.validation.layout;

import com.easybi.common.exception.BizException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class DashboardSaveValidatorTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void rejectsLegacyFilterTypes() throws Exception {
        var cfg = mapper.readTree("{\"fieldName\":\"x\",\"filterType\":\"numberRange\"}");
        assertThrows(BizException.class, () -> DashboardSaveValidator.validateFilterConfig(cfg));
    }

    @Test
    void acceptsRangeWithVariant() throws Exception {
        var cfg = mapper.readTree("""
                {"fieldName":"amount","datasetId":"ds1","filterType":"range","rangeVariant":"input",
                 "rangeMin":0,"rangeMax":100}
                """);
        assertDoesNotThrow(() -> DashboardSaveValidator.validateFilterConfig(cfg));
    }

    @Test
    void rejectsFilterWithoutDatasetId() throws Exception {
        var cfg = mapper.readTree("""
                {"fieldName":"amount","filterType":"range","rangeVariant":"input"}
                """);
        assertThrows(BizException.class, () -> DashboardSaveValidator.validateFilterConfig(cfg));
    }

    @Test
    void rejectsInvalidRangeBounds() throws Exception {
        var cfg = mapper.readTree("""
                {"fieldName":"amount","datasetId":"ds1","filterType":"range","rangeVariant":"input",
                 "rangeMin":50,"rangeMax":10}
                """);
        assertThrows(BizException.class, () -> DashboardSaveValidator.validateFilterConfig(cfg));
    }

    @Test
    void rejectsForeignBarStyleOnLine() throws Exception {
        var cfg = mapper.readTree("""
                {"chartType":"line",
                 "dimensions":[{"field_name":"region"}],
                 "measures":[{"field_name":"amount","aggregation":"sum"}],
                 "barStyle":{"orientation":"horizontal"}}
                """);
        assertThrows(BizException.class, () -> DashboardSaveValidator.validateForeignChartFields(cfg, "line"));
    }

    @Test
    void rejectsCellFormatRuleWithoutField() throws Exception {
        var cfg = mapper.readTree("""
                {"chartType":"table","formatRules":[{"target":"cell","op":"gt","value":1}]}
                """);
        assertThrows(BizException.class, () -> DashboardSaveValidator.validateChartConfig(cfg));
    }

    @Test
    void rejectsCellFormatRuleOnCartesianChart() throws Exception {
        var cfg = mapper.readTree("""
                {"chartType":"bar","formatRules":[{"target":"cell","field":"m","op":"gt","value":1}]}
                """);
        assertThrows(BizException.class, () -> DashboardSaveValidator.validateChartConfig(cfg));
    }

    @Test
    void rejectsSeriesFormatRuleOnTable() throws Exception {
        var cfg = mapper.readTree("""
                {"chartType":"table","formatRules":[{"target":"series","op":"gt","value":1}]}
                """);
        assertThrows(BizException.class, () -> DashboardSaveValidator.validateChartConfig(cfg));
    }
}
