package com.easybi.server.validation.layout;

import com.easybi.query.ChartConfigNormalizer;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;

/**
 * 保存/读取时规范化仪表盘 JSON（range 筛选默认 variant、清理废弃字段）。
 */
public final class DashboardConfigNormalizer {

    private DashboardConfigNormalizer() {
    }

    public record NormalizedChart(String chartType, JsonNode config) {
    }

    public static JsonNode normalizeLayout(JsonNode layoutConfig, ObjectMapper mapper) {
        if (layoutConfig == null || !layoutConfig.isObject()) {
            return layoutConfig;
        }
        ObjectNode layout = (ObjectNode) layoutConfig.deepCopy();
        JsonNode widgets = layout.path("widgets");
        if (!widgets.isArray()) {
            return layout;
        }
        var normalizedWidgets = JsonNodeFactory.instance.arrayNode();
        for (JsonNode widget : widgets) {
            if (!widget.isObject()) {
                normalizedWidgets.add(widget);
                continue;
            }
            ObjectNode w = (ObjectNode) widget.deepCopy();
            if ("filter".equals(w.path("type").asText())) {
                JsonNode config = w.path("config");
                if (config.isObject()) {
                    w.set("config", normalizeFilterConfig((ObjectNode) config.deepCopy()));
                }
            }
            normalizedWidgets.add(w);
        }
        layout.set("widgets", normalizedWidgets);
        return layout;
    }

    public static NormalizedChart normalizeChart(String chartType, JsonNode config, ObjectMapper mapper) {
        ObjectNode cfg = ChartConfigNormalizer.normalize(config, chartType);
        String type = cfg.path("chartType").asText("bar");
        return new NormalizedChart(type, cfg);
    }

    private static ObjectNode normalizeFilterConfig(ObjectNode config) {
        if ("range".equals(config.path("filterType").asText("select")) && !config.hasNonNull("rangeVariant")) {
            config.put("rangeVariant", "input");
        }
        config.remove("options");
        config.remove("treeData");
        return config;
    }
}
