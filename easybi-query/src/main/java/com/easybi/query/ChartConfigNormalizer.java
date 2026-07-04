package com.easybi.query;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;

/**
 * 持久化 chartConfig normalize：族 prune + 空槽 strip（与前端 normalizePersistedChartConfig 对齐）。
 */
public final class ChartConfigNormalizer {

    private ChartConfigNormalizer() {
    }

    public static ObjectNode normalize(JsonNode config, String chartType) {
        ObjectNode cfg = config != null && config.isObject()
                ? (ObjectNode) config.deepCopy()
                : JsonNodeFactory.instance.objectNode();
        String type = chartType != null && !chartType.isBlank()
                ? chartType
                : cfg.path("chartType").asText("bar");
        if ("group_table".equals(type)) {
            type = "table";
        }
        cfg.put("chartType", type);
        pruneForeignFields(cfg, type);
        stripEmptyFieldBindings(cfg, type);
        return cfg;
    }

    static void pruneForeignFields(ObjectNode cfg, String type) {
        String family = ChartFamilies.of(type);

        if (!"bar".equals(type)) {
            cfg.remove("barStyle");
        }
        if (!"pie".equals(type)) {
            cfg.remove("pieStyle");
        }
        if (!"gauge".equals(type)) {
            cfg.remove("gauge");
        }
        if (!"progress".equals(type)) {
            cfg.remove("progress");
        }
        if (!"kpi".equals(type)) {
            cfg.remove("kpiCompare");
            cfg.remove("kpiStyle");
        }
        if (!"combo".equals(type)) {
            cfg.remove("comboSeries");
        }

        if (!"pivot".equals(family)) {
            cfg.remove("pivotTotals");
            cfg.remove("rows");
            cfg.remove("columns");
        }

        if (!"table".equals(family)) {
            cfg.remove("tableSort");
        }

        if (!"cartesian".equals(family)) {
            cfg.remove("markLines");
        }

        if (!"cartesian".equals(family) && !"table".equals(family)) {
            cfg.remove("formatRules");
        }

        if (!"cartesian".equals(family) && !"dim_single_metric".equals(family) && !"heatmap".equals(family)) {
            cfg.remove("series");
        }
    }

    static void stripEmptyFieldBindings(ObjectNode cfg, String type) {
        String family = ChartFamilies.of(type);
        cfg.set("dimensions", filterFilledDims(cfg.path("dimensions")));
        cfg.set("measures", filterFilledMeasures(cfg.path("measures")));

        if ("cartesian".equals(family) || "dim_single_metric".equals(family) || "heatmap".equals(family)) {
            cfg.set("series", filterFilledDims(cfg.path("series")));
        } else {
            cfg.remove("series");
        }

        if ("pivot".equals(family)) {
            cfg.set("rows", filterFilledDims(cfg.path("rows")));
            cfg.set("columns", filterFilledDims(cfg.path("columns")));
        } else {
            cfg.remove("rows");
            cfg.remove("columns");
        }
    }

    private static ArrayNode filterFilledDims(JsonNode array) {
        ArrayNode result = JsonNodeFactory.instance.arrayNode();
        if (!array.isArray()) {
            return result;
        }
        for (JsonNode node : array) {
            if (!node.path("field_name").asText("").isBlank()) {
                result.add(node);
            }
        }
        return result;
    }

    private static ArrayNode filterFilledMeasures(JsonNode array) {
        ArrayNode result = JsonNodeFactory.instance.arrayNode();
        if (!array.isArray()) {
            return result;
        }
        for (JsonNode node : array) {
            if (!node.path("field_name").asText("").isBlank()) {
                result.add(node);
            }
        }
        return result;
    }
}
