package com.easybi.server.validation.layout;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;

/** 公开仪表盘 metadata：从 layout 中移除内部标识（如筛选器 datasetId）。 */
public final class PublicLayoutSanitizer {

    private PublicLayoutSanitizer() {
    }

    public static JsonNode redactForPublic(JsonNode layout) {
        if (layout == null || layout.isNull()) {
            return layout;
        }
        JsonNode copy = layout.deepCopy();
        redactWidgetsDeep(copy.path("widgets"));
        JsonNode mobile = copy.path("mobile");
        if (mobile.isObject()) {
            redactWidgetsDeep(mobile.path("widgets"));
        }
        return copy;
    }

    private static void redactWidgetsDeep(JsonNode widgets) {
        if (widgets == null || !widgets.isArray()) {
            return;
        }
        for (JsonNode widget : widgets) {
            if (!widget.isObject()) {
                continue;
            }
            if ("filter".equals(widget.path("type").asText())) {
                JsonNode config = widget.get("config");
                if (config instanceof ObjectNode configObj) {
                    configObj.remove("datasetId");
                }
            }
            if ("tab".equals(widget.path("type").asText())) {
                JsonNode tabs = widget.path("config").path("tabs");
                if (tabs.isArray()) {
                    for (JsonNode tab : tabs) {
                        redactWidgetsDeep(tab.path("widgets"));
                    }
                }
            }
        }
    }
}
