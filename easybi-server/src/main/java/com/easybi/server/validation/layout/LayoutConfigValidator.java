package com.easybi.server.validation.layout;

import com.easybi.common.exception.BizException;
import com.easybi.query.ChartConfigSanitizer;
import com.easybi.server.validation.security.UrlSecurityValidator;
import com.fasterxml.jackson.databind.JsonNode;

import java.util.Set;

/**
 * 仪表盘 layout widget 配置 schema 校验（与前端 DashboardWidget 类型对齐）。
 */
public final class LayoutConfigValidator {

    private static final Set<String> WIDGET_TYPES = Set.of(
            "chart", "filter", "text", "image", "divider", "tab", "web");

    private static final Set<String> FILTER_TYPES = Set.of(
            "select", "dateRange", "tree", "input", "button", "range");

    private LayoutConfigValidator() {
    }

    public static void validate(JsonNode layoutConfig) {
        if (layoutConfig == null || layoutConfig.isNull()) {
            throw new BizException(400, "layoutConfig is required");
        }
        if (layoutConfig.has("background")) {
            UrlSecurityValidator.validateOptionalHexColor(
                    layoutConfig.path("background").asText(null), "layoutConfig.background");
        }
        if (layoutConfig.has("positionMode")) {
            String positionMode = layoutConfig.path("positionMode").asText("");
            if (!Set.of("grid", "free").contains(positionMode)) {
                throw new BizException(400, "Invalid positionMode: " + positionMode);
            }
        }
        JsonNode widgets = layoutConfig.path("widgets");
        if (!widgets.isArray()) {
            throw new BizException(400, "layoutConfig.widgets must be an array");
        }
        java.util.List<JsonNode> allWidgets = new java.util.ArrayList<>();
        collectWidgetsDeep(widgets, allWidgets);
        JsonNode mobileWidgets = layoutConfig.path("mobile").path("widgets");
        if (!mobileWidgets.isMissingNode() && !mobileWidgets.isNull()) {
            if (!mobileWidgets.isArray()) {
                throw new BizException(400, "layoutConfig.mobile.widgets must be an array");
            }
            collectWidgetsDeep(mobileWidgets, allWidgets);
        }
        java.util.Set<String> widgetIds = new java.util.HashSet<>();
        java.util.Set<String> chartWidgetIds = new java.util.HashSet<>();
        for (JsonNode widget : allWidgets) {
            String id = requireText(widget, "id", "Widget id is required");
            if (!widgetIds.add(id)) {
                throw new BizException(400, "Duplicate widget id: " + id);
            }
            if ("chart".equals(widget.path("type").asText())) {
                chartWidgetIds.add(id);
            }
            validateWidget(widget);
        }
        for (JsonNode widget : allWidgets) {
            validateWidgetReferences(widget, widgetIds, chartWidgetIds, allWidgets);
        }
    }

    private static void collectWidgetsDeep(JsonNode widgets, java.util.List<JsonNode> out) {
        if (!widgets.isArray()) {
            return;
        }
        for (JsonNode widget : widgets) {
            out.add(widget);
            if ("tab".equals(widget.path("type").asText())) {
                JsonNode tabs = widget.path("config").path("tabs");
                if (tabs.isArray()) {
                    for (JsonNode tab : tabs) {
                        collectWidgetsDeep(tab.path("widgets"), out);
                    }
                }
            }
        }
    }

    private static void validateWidget(JsonNode widget) {
        requireText(widget, "id", "Widget id is required");
        String type = requireText(widget, "type", "Widget type is required");
        if (!WIDGET_TYPES.contains(type)) {
            throw new BizException(400, "Unknown widget type: " + type);
        }
        requireNumber(widget, "x", "Widget x is required");
        requireNumber(widget, "y", "Widget y is required");
        requireNumber(widget, "w", "Widget w is required");
        requireNumber(widget, "h", "Widget h is required");
        validateOptionalFreeRect(widget.path("free"));

        JsonNode config = widget.path("config");
        if (config.isMissingNode() || config.isNull()) {
            return;
        }
        switch (type) {
            case "filter" -> validateFilterConfig(config);
            case "text" -> validateTextConfig(config);
            case "image" -> validateImageConfig(config);
            case "web" -> validateWebConfig(config);
            case "tab" -> validateTabConfig(config);
            case "divider" -> validateDividerConfig(config);
            default -> {
            }
        }
    }

    private static void validateFilterConfig(JsonNode config) {
        requireText(config, "fieldName", "Filter fieldName is required");
        requireText(config, "datasetId", "Filter datasetId is required");
        String filterType = config.path("filterType").asText("select");
        if (!FILTER_TYPES.contains(filterType)) {
            throw new BizException(400, "Unknown filterType: " + filterType);
        }
        if ("range".equals(filterType)) {
            String variant = config.path("rangeVariant").asText("");
            if (variant.isBlank()) {
                throw new BizException(400, "range filter requires rangeVariant (input/slider)");
            }
            if (!Set.of("input", "slider").contains(variant)) {
                throw new BizException(400, "Invalid rangeVariant: " + variant);
            }
        }
    }

    private static void validateTextConfig(JsonNode config) {
        if (config.path("content").asText("").isBlank()) {
            throw new BizException(400, "Text widget content is required");
        }
    }

    private static void validateImageConfig(JsonNode config) {
        UrlSecurityValidator.validateExternalUrl(config.path("url").asText(null), "Image widget url");
    }

    private static void validateWebConfig(JsonNode config) {
        UrlSecurityValidator.validateExternalUrl(config.path("url").asText(null), "Web widget url");
    }

    private static void validateTabConfig(JsonNode config) {
        JsonNode tabs = config.path("tabs");
        if (!tabs.isArray() || tabs.isEmpty()) {
            throw new BizException(400, "Tab widget requires at least one tab");
        }
        for (JsonNode tab : tabs) {
            requireText(tab, "key", "Tab key is required");
            requireText(tab, "label", "Tab label is required");
            JsonNode widgetIds = tab.path("widgetIds");
            if (!widgetIds.isMissingNode() && !widgetIds.isNull() && !widgetIds.isArray()) {
                throw new BizException(400, "Tab widgetIds must be an array");
            }
            JsonNode nested = tab.path("widgets");
            if (!nested.isMissingNode() && !nested.isNull() && !nested.isArray()) {
                throw new BizException(400, "Tab widgets must be an array");
            }
        }
    }

    private static void validateDividerConfig(JsonNode config) {
        String orientation = config.path("orientation").asText("");
        if (!orientation.isBlank() && !Set.of("horizontal", "vertical").contains(orientation)) {
            throw new BizException(400, "Invalid divider orientation: " + orientation);
        }
    }

    private static void validateWidgetReferences(
            JsonNode widget,
            java.util.Set<String> widgetIds,
            java.util.Set<String> chartWidgetIds,
            java.util.List<JsonNode> allWidgets) {
        String widgetId = widget.path("id").asText("");
        String type = widget.path("type").asText("");

        if ("tab".equals(type)) {
            JsonNode tabs = widget.path("config").path("tabs");
            if (tabs.isArray()) {
                for (JsonNode tab : tabs) {
                    JsonNode tabWidgetIds = tab.path("widgetIds");
                    if (tabWidgetIds.isArray()) {
                        for (JsonNode ref : tabWidgetIds) {
                            String refId = ref.asText("").trim();
                            if (refId.isBlank()) {
                                continue;
                            }
                            if (refId.equals(widgetId)) {
                                throw new BizException(400, "Tab widget cannot reference itself");
                            }
                            if (!widgetIds.contains(refId)) {
                                throw new BizException(400, "Tab widgetIds references unknown widget: " + refId);
                            }
                        }
                    }
                }
            }
        }

        if ("filter".equals(type)) {
            JsonNode targets = widget.path("config").path("targetChartIds");
            if (targets.isArray()) {
                for (JsonNode t : targets) {
                    String chartWidgetId = t.asText("").trim();
                    if (!chartWidgetId.isBlank() && !chartWidgetIds.contains(chartWidgetId)) {
                        throw new BizException(400, "Filter targetChartIds references unknown chart widget: " + chartWidgetId);
                    }
                }
            }
        }

        if ("chart".equals(type)) {
            validateLinkageOutput(widget, chartWidgetIds, allWidgets);
        }
    }

    private static void validateLinkageOutput(
            JsonNode widget,
            java.util.Set<String> chartWidgetIds,
            java.util.List<JsonNode> allWidgets) {
        JsonNode rules = widget.path("linkageOutput");
        if (!rules.isArray() || rules.isEmpty()) {
            return;
        }
        String sourceId = widget.path("id").asText("");
        for (JsonNode rule : rules) {
            String ruleSourceId = rule.path("sourceWidgetId").asText("").trim();
            if (!ruleSourceId.isBlank() && !ruleSourceId.equals(sourceId)) {
                throw new BizException(400, "Linkage rule sourceWidgetId must match widget id");
            }
            String targetId = rule.path("targetWidgetId").asText("").trim();
            if (targetId.isBlank()) {
                throw new BizException(400, "Linkage rule requires targetWidgetId");
            }
            if (!chartWidgetIds.contains(targetId)) {
                throw new BizException(400, "Linkage targetWidgetId references unknown chart widget: " + targetId);
            }
            validateLinkageFieldId(rule.path("sourceFieldId").asText(""), "Linkage sourceFieldId");
            String targetFieldId = rule.path("targetFieldId").asText("").trim();
            if (!targetFieldId.isBlank()) {
                validateLinkageFieldId(targetFieldId, "Linkage targetFieldId");
            }
            if (wouldCreateLinkageCycle(allWidgets, sourceId, targetId)) {
                throw new BizException(400, "Linkage rules cannot form a cycle");
            }
        }
    }

    private static void validateLinkageFieldId(String fieldId, String label) {
        if (fieldId == null || fieldId.isBlank()) {
            throw new BizException(400, label + " is required");
        }
        String normalized = fieldId.startsWith("f-") ? fieldId.substring(2) : fieldId;
        ChartConfigSanitizer.validateSqlIdentifier(normalized, label);
    }

    private static boolean wouldCreateLinkageCycle(java.util.List<JsonNode> allWidgets, String sourceId, String targetId) {
        if (sourceId.equals(targetId)) {
            return true;
        }
        java.util.Map<String, java.util.List<String>> adj = new java.util.HashMap<>();
        for (JsonNode w : allWidgets) {
            JsonNode out = w.path("linkageOutput");
            if (!out.isArray()) {
                continue;
            }
            String wid = w.path("id").asText("");
            for (JsonNode rule : out) {
                String to = rule.path("targetWidgetId").asText("").trim();
                if (!to.isBlank()) {
                    adj.computeIfAbsent(wid, k -> new java.util.ArrayList<>()).add(to);
                }
            }
        }
        java.util.Set<String> visited = new java.util.HashSet<>();
        java.util.ArrayDeque<String> stack = new java.util.ArrayDeque<>();
        stack.push(targetId);
        while (!stack.isEmpty()) {
            String cur = stack.pop();
            if (sourceId.equals(cur)) {
                return true;
            }
            if (!visited.add(cur)) {
                continue;
            }
            for (String next : adj.getOrDefault(cur, java.util.List.of())) {
                stack.push(next);
            }
        }
        return false;
    }

    private static void validateOptionalFreeRect(JsonNode free) {
        if (free.isMissingNode() || free.isNull()) {
            return;
        }
        requireNumber(free, "left", "Widget free.left is required when free is set");
        requireNumber(free, "top", "Widget free.top is required when free is set");
        requireNumber(free, "width", "Widget free.width is required when free is set");
        requireNumber(free, "height", "Widget free.height is required when free is set");
        JsonNode zIndex = free.get("zIndex");
        if (zIndex != null && !zIndex.isNull() && !zIndex.isNumber()) {
            throw new BizException(400, "Widget free.zIndex must be a number");
        }
    }

    private static String requireText(JsonNode node, String field, String message) {
        String value = node.path(field).asText("").trim();
        if (value.isBlank()) {
            throw new BizException(400, message);
        }
        return value;
    }

    private static void requireNumber(JsonNode node, String field, String message) {
        JsonNode n = node.get(field);
        if (n == null || n.isNull() || !n.isNumber()) {
            throw new BizException(400, message);
        }
    }
}
