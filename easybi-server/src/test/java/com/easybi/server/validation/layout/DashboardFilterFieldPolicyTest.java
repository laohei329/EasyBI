package com.easybi.server.validation.layout;

import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiChart;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class DashboardFilterFieldPolicyTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void allowsConfiguredFilterField() throws Exception {
        var layout = mapper.readTree("""
                {
                  "widgets": [{
                    "id": "f1",
                    "type": "filter",
                    "config": {
                      "datasetId": "ds-1",
                      "fieldName": "region"
                    }
                  }]
                }
                """);
        BiChart chart = new BiChart();
        chart.setId("c1");
        chart.setDatasetId("ds-1");

        assertDoesNotThrow(() -> DashboardFilterFieldPolicy.requireFilterField(
                layout, List.of(chart), "ds-1", "region", null));
    }

    @Test
    void rejectsFieldNotInFilterWidgets() throws Exception {
        var layout = mapper.readTree("""
                {
                  "widgets": [{
                    "id": "f1",
                    "type": "filter",
                    "config": {
                      "datasetId": "ds-1",
                      "fieldName": "region"
                    }
                  }]
                }
                """);
        BiChart chart = new BiChart();
        chart.setId("c1");
        chart.setDatasetId("ds-1");

        BizException ex = assertThrows(BizException.class, () ->
                DashboardFilterFieldPolicy.requireFilterField(
                        layout, List.of(chart), "ds-1", "secret_col", null));
        assertEquals(403, ex.getCode());
    }

    @Test
    void allowsFilterOnlyDatasetWithoutCharts() throws Exception {
        var layout = mapper.readTree("""
                {
                  "widgets": [{
                    "id": "f1",
                    "type": "filter",
                    "config": {
                      "datasetId": "ds-filter",
                      "fieldName": "region"
                    }
                  }]
                }
                """);
        assertDoesNotThrow(() -> DashboardFilterFieldPolicy.requireFilterField(
                layout, List.of(), "ds-filter", "region", null));
        assertEquals(true, DashboardFilterFieldPolicy.isDatasetReferenced(layout, List.of(), "ds-filter"));
    }

    @Test
    void fieldNameMatchingIsCaseInsensitive() throws Exception {
        var layout = mapper.readTree("""
                {
                  "widgets": [{
                    "id": "f1",
                    "type": "filter",
                    "config": {
                      "datasetId": "ds-1",
                      "fieldName": "Region"
                    }
                  }]
                }
                """);
        assertDoesNotThrow(() -> DashboardFilterFieldPolicy.requireFilterField(
                layout, List.of(), "ds-1", "region", null));
    }

    @Test
    void allowsFilterFieldWhenTargetChartsSpanMultipleDatasets() throws Exception {
        var layout = mapper.readTree("""
                {
                  "widgets": [{
                    "id": "f1",
                    "type": "filter",
                    "config": {
                      "targetChartIds": ["c1", "c2"],
                      "fieldName": "region"
                    }
                  }]
                }
                """);
        BiChart chart1 = new BiChart();
        chart1.setId("c1");
        chart1.setDatasetId("ds-1");
        BiChart chart2 = new BiChart();
        chart2.setId("c2");
        chart2.setDatasetId("ds-2");
        List<BiChart> charts = List.of(chart1, chart2);

        assertDoesNotThrow(() -> DashboardFilterFieldPolicy.requireFilterField(
                layout, charts, "ds-1", "region", null));
        assertDoesNotThrow(() -> DashboardFilterFieldPolicy.requireFilterField(
                layout, charts, "ds-2", "region", null));
        BizException ex = assertThrows(BizException.class, () ->
                DashboardFilterFieldPolicy.requireFilterField(
                        layout, charts, "ds-3", "region", null));
        assertEquals(403, ex.getCode());
    }
}
