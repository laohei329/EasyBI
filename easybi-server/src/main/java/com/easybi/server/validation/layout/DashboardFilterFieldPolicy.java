package com.easybi.server.validation.layout;

import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiChart;
import com.easybi.server.service.query.DashboardQueryScopeResolver;
import com.fasterxml.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/** 公开页 field-values：仅允许仪表盘筛选器 widget 暴露的字段。 */
public final class DashboardFilterFieldPolicy {

    private DashboardFilterFieldPolicy() {
    }

    public static void requireFilterField(
            JsonNode layout,
            List<BiChart> charts,
            String datasetId,
            String fieldName) {
        requireFilterField(layout, charts, datasetId, fieldName, null);
    }

    public static void requireFilterField(
            JsonNode layout,
            List<BiChart> charts,
            String datasetId,
            String fieldName,
            String parentField) {
        requireFilterField(layout, charts, datasetId, fieldName, parentField, null, null, null);
    }

    public static void requireFilterField(
            JsonNode layout,
            List<BiChart> charts,
            String datasetId,
            String fieldName,
            String parentField,
            Map<String, String> tabActiveKeys,
            Integer viewportWidth,
            String layoutMode) {
        Set<String> allowed = collectAllowedFields(
                layout, charts, datasetId, tabActiveKeys, viewportWidth, layoutMode);
        String field = normalize(fieldName);
        if (field.isEmpty() || !allowed.contains(field)) {
            throw new BizException(403, "Field is not exposed by dashboard filters");
        }
        if (parentField != null && !parentField.isBlank()) {
            String parent = normalize(parentField);
            if (!allowed.contains(parent)) {
                throw new BizException(403, "Parent field is not exposed by dashboard filters");
            }
        }
    }

    static Set<String> collectAllowedFields(JsonNode layout, List<BiChart> charts, String datasetId) {
        return collectAllowedFields(layout, charts, datasetId, null, null, null);
    }

    static Set<String> collectAllowedFields(
            JsonNode layout,
            List<BiChart> charts,
            String datasetId,
            Map<String, String> tabActiveKeys,
            Integer viewportWidth,
            String layoutMode) {
        Map<String, BiChart> chartById = charts.stream()
                .collect(Collectors.toMap(BiChart::getId, c -> c, (a, b) -> a));
        String targetDataset = datasetId != null ? datasetId.trim() : "";
        Set<String> allowed = new HashSet<>();
        Set<String> visibleFilterIds = DashboardQueryScopeResolver.resolveVisibleFilterWidgetIds(
                layout, tabActiveKeys, viewportWidth, layoutMode);
        List<JsonNode> allWidgets = collectAllWidgets(layout);
        Map<String, JsonNode> widgetById = indexWidgetsById(allWidgets);
        List<JsonNode> scopedWidgets = allWidgets.stream()
                .filter(w -> "filter".equals(w.path("type").asText(""))
                        && visibleFilterIds.contains(w.path("id").asText("").trim()))
                .toList();
        collectFromWidgets(scopedWidgets, chartById, charts, widgetById, targetDataset, allowed);
        return allowed;
    }

    /** dataset 被 chart 或 layout 筛选器 widget 引用。 */
    public static boolean isDatasetReferenced(JsonNode layout, List<BiChart> charts, String datasetId) {
        if (datasetId == null || datasetId.isBlank()) {
            return false;
        }
        String target = datasetId.trim();
        for (BiChart chart : charts) {
            if (target.equals(chart.getDatasetId())) {
                return true;
            }
        }
        List<JsonNode> allWidgets = collectAllWidgets(layout);
        Map<String, BiChart> chartById = charts.stream()
                .collect(Collectors.toMap(BiChart::getId, c -> c, (a, b) -> a));
        for (JsonNode widget : allWidgets) {
            if (!"filter".equals(widget.path("type").asText())) {
                continue;
            }
            if (filterTargetsDataset(widget.path("config"), chartById, charts, target)) {
                return true;
            }
        }
        return false;
    }

    private static void collectFromWidgets(
            List<JsonNode> widgets,
            Map<String, BiChart> chartById,
            List<BiChart> charts,
            Map<String, JsonNode> widgetById,
            String datasetId,
            Set<String> allowed) {
        for (JsonNode widget : widgets) {
            if (!widget.isObject()) {
                continue;
            }
            String type = widget.path("type").asText("");
            if ("filter".equals(type)) {
                if (filterTargetsDataset(widget.path("config"), chartById, charts, datasetId)) {
                    JsonNode config = widget.path("config");
                    addField(allowed, config.path("fieldName").asText(null));
                    addField(allowed, config.path("treeParentField").asText(null));
                    JsonNode cascadeFrom = config.path("cascadeFrom");
                    if (cascadeFrom.isObject() && !cascadeFrom.isNull()) {
                        addField(allowed, cascadeFrom.path("linkFieldName").asText(null));
                        String parentId = cascadeFrom.path("widgetId").asText("").trim();
                        JsonNode parent = widgetById.get(parentId);
                        if (parent != null && "filter".equals(parent.path("type").asText())) {
                            addField(allowed, parent.path("config").path("fieldName").asText(null));
                        }
                    }
                }
            } else if ("tab".equals(type)) {
                JsonNode tabs = widget.path("config").path("tabs");
                if (tabs.isArray()) {
                    for (JsonNode tab : tabs) {
                        collectFromWidgets(collectWidgetArray(tab.path("widgets")), chartById, charts, widgetById, datasetId, allowed);
                    }
                }
            }
        }
    }

    private static Map<String, JsonNode> indexWidgetsById(List<JsonNode> widgets) {
        Map<String, JsonNode> byId = new java.util.LinkedHashMap<>();
        for (JsonNode widget : widgets) {
            if (widget.isObject()) {
                String id = widget.path("id").asText("").trim();
                if (!id.isEmpty()) {
                    byId.put(id, widget);
                }
            }
        }
        return byId;
    }

    private static boolean filterTargetsDataset(
            JsonNode config,
            Map<String, BiChart> chartById,
            List<BiChart> charts,
            String datasetId) {
        String explicit = config.path("datasetId").asText("").trim();
        if (!explicit.isEmpty()) {
            return datasetId.equals(explicit);
        }
        JsonNode targets = config.path("targetChartIds");
        if (targets.isArray() && !targets.isEmpty()) {
            for (JsonNode target : targets) {
                BiChart chart = chartById.get(target.asText("").trim());
                if (chart != null && datasetId.equals(chart.getDatasetId())) {
                    return true;
                }
            }
            return false;
        }
        return charts.stream().anyMatch(c -> datasetId.equals(c.getDatasetId()));
    }

    private static String resolveFilterDatasetId(
            JsonNode config,
            Map<String, BiChart> chartById,
            List<BiChart> charts) {
        String explicit = config.path("datasetId").asText("").trim();
        if (!explicit.isEmpty()) {
            return explicit;
        }
        JsonNode targets = config.path("targetChartIds");
        if (targets.isArray() && !targets.isEmpty()) {
            for (JsonNode target : targets) {
                BiChart chart = chartById.get(target.asText("").trim());
                if (chart != null && chart.getDatasetId() != null && !chart.getDatasetId().isBlank()) {
                    return chart.getDatasetId();
                }
            }
            return "";
        }
        return charts.stream()
                .map(BiChart::getDatasetId)
                .filter(id -> id != null && !id.isBlank())
                .findFirst()
                .orElse("");
    }

    private static List<JsonNode> collectAllWidgets(JsonNode layout) {
        List<JsonNode> all = new ArrayList<>();
        all.addAll(collectWidgetArray(layout.path("widgets")));
        JsonNode mobile = layout.path("mobile");
        if (mobile.isObject()) {
            all.addAll(collectWidgetArray(mobile.path("widgets")));
        }
        for (JsonNode widget : new ArrayList<>(all)) {
            if ("tab".equals(widget.path("type").asText())) {
                JsonNode tabs = widget.path("config").path("tabs");
                if (tabs.isArray()) {
                    for (JsonNode tab : tabs) {
                        all.addAll(collectWidgetArray(tab.path("widgets")));
                    }
                }
            }
        }
        return all;
    }

    private static List<JsonNode> collectWidgetArray(JsonNode widgets) {
        List<JsonNode> out = new ArrayList<>();
        if (widgets != null && widgets.isArray()) {
            widgets.forEach(out::add);
        }
        return out;
    }

    private static void addField(Set<String> allowed, String fieldName) {
        String normalized = normalize(fieldName);
        if (!normalized.isEmpty()) {
            allowed.add(normalized);
        }
    }

    private static String normalize(String fieldName) {
        return fieldName == null ? "" : fieldName.trim().toLowerCase(Locale.ROOT);
    }
}
