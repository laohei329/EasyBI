package com.easybi.query;

import com.easybi.common.exception.BizException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ChartTypeRequirementsTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void barRejectsTwoDimensions() throws Exception {
        var cfg = mapper.readTree("""
                {"dimensions":[{"field_name":"a"},{"field_name":"b"}],"measures":[{"field_name":"m"}]}
                """);
        assertThrows(BizException.class, () -> ChartTypeRequirements.validateStructure(cfg, "bar"));
    }

    @Test
    void barAcceptsOneDimensionAndSeries() throws Exception {
        var cfg = mapper.readTree("""
                {"dimensions":[{"field_name":"a"}],"series":[{"field_name":"s"}],
                 "measures":[{"field_name":"m"}]}
                """);
        assertDoesNotThrow(() -> ChartTypeRequirements.validateStructure(cfg, "bar"));
    }

    @Test
    void barRejectsTwoSeries() throws Exception {
        var cfg = mapper.readTree("""
                {"dimensions":[{"field_name":"a"}],
                 "series":[{"field_name":"s1"},{"field_name":"s2"}],
                 "measures":[{"field_name":"m"}]}
                """);
        assertThrows(BizException.class, () -> ChartTypeRequirements.validateStructure(cfg, "bar"));
    }

    @Test
    void resolveCanonicalPrefersConfigChartType() {
        assertEquals("line", com.easybi.common.constants.ChartTypes.resolveCanonical("bar", "line"));
        assertEquals("bar", com.easybi.common.constants.ChartTypes.resolveCanonical("bar", ""));
    }

    @Test
    void resolveCanonicalNormalizesLegacyGroupTable() {
        assertEquals("table", com.easybi.common.constants.ChartTypes.resolveCanonical("group_table", ""));
        assertEquals("table", com.easybi.common.constants.ChartTypes.resolveCanonical("bar", "group_table"));
    }
}
