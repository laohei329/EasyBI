package com.easybi.server.service.query;

import com.fasterxml.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * 服务端仪表盘查询 scope（与前端 dashboardQueryScope / tabVisibility 对齐）。
 * 将 layout + Tab 可见性 + viewport 解析为可查询的 chart widgetId 集合。
 */
public final class DashboardQueryScopeResolver {

    public static final int MOBILE_BREAKPOINT = 768;

    private DashboardQueryScopeResolver() {
    }

    /**
     * 合并客户端 widgetIds 与服务端 layout scope。
     * client 为 null 时使用服务端可见集合；client 为空列表则返回空；否则取交集。
     */
    public static List<String> resolveEffectiveWidgetIds(
            JsonNode layout,
            List<String> clientWidgetIds,
            Map<String, String> tabActiveKeys,
            Integer viewportWidth,
            String layoutMode) {
        if (clientWidgetIds != null && clientWidgetIds.isEmpty()) {
            return List.of();
        }
        Set<String> serverVisible = resolveVisibleChartWidgetIds(layout, tabActiveKeys, viewportWidth, layoutMode);
        if (clientWidgetIds == null) {
            return serverVisible.isEmpty() ? List.of() : new ArrayList<>(serverVisible);
        }
        return clientWidgetIds.stream().filter(serverVisible::contains).toList();
    }

    /** 当前画布 + Tab 可见性下的 chart widget id 集合 */
    public static Set<String> resolveVisibleChartWidgetIds(
            JsonNode layout,
            Map<String, String> tabActiveKeys,
            Integer viewportWidth,
            String layoutMode) {
        if (layout == null || layout.isNull()) {
            return Set.of();
        }
        JsonNode roots = viewerRootWidgets(layout, viewportWidth, layoutMode);
        Map<String, String> activeKeys = tabActiveKeys != null && !tabActiveKeys.isEmpty()
                ? tabActiveKeys
                : defaultTabActiveKeys(layout);
        Set<String> hidden = hiddenWidgetIdsByTab(roots, activeKeys);
        Set<String> visible = new HashSet<>();
        collectVisibleChartWidgetIds(roots, hidden, visible);
        return visible;
    }

    static JsonNode viewerRootWidgets(JsonNode layout, Integer viewportWidth, String layoutMode) {
        JsonNode mobile = layout.path("mobile").path("widgets");
        boolean hasMobile = mobile.isArray() && !mobile.isEmpty();
        if ("mobile".equalsIgnoreCase(layoutMode != null ? layoutMode : "")) {
            return hasMobile ? mobile : layout.path("widgets");
        }
        if (viewportWidth != null && viewportWidth < MOBILE_BREAKPOINT && hasMobile) {
            return mobile;
        }
        return layout.path("widgets");
    }

    static Map<String, String> defaultTabActiveKeys(JsonNode layout) {
        Map<String, String> keys = new HashMap<>();
        scanDefaultTabKeys(layout.path("widgets"), keys);
        JsonNode mobileWidgets = layout.path("mobile").path("widgets");
        if (mobileWidgets.isArray()) {
            scanDefaultTabKeys(mobileWidgets, keys);
        }
        return keys;
    }

    private static void scanDefaultTabKeys(JsonNode widgets, Map<String, String> keys) {
        if (!widgets.isArray()) {
            return;
        }
        for (JsonNode w : widgets) {
            if (!"tab".equals(w.path("type").asText())) {
                continue;
            }
            String id = w.path("id").asText("");
            JsonNode tabs = w.path("config").path("tabs");
            if (tabs.isArray() && !tabs.isEmpty()) {
                keys.putIfAbsent(id, tabs.get(0).path("key").asText(""));
            }
            if (tabs.isArray()) {
                for (JsonNode tab : tabs) {
                    scanDefaultTabKeys(tab.path("widgets"), keys);
                }
            }
        }
    }

    static Set<String> hiddenWidgetIdsByTab(JsonNode rootWidgets, Map<String, String> activeTabByWidget) {
        Set<String> hidden = new HashSet<>();
        if (!rootWidgets.isArray()) {
            return hidden;
        }
        for (JsonNode w : rootWidgets) {
            if ("tab".equals(w.path("type").asText())) {
                processTabWidget(w, activeTabByWidget, hidden);
            }
        }
        return hidden;
    }

    private static void processTabWidget(
            JsonNode tabWidget,
            Map<String, String> activeTabByWidget,
            Set<String> hidden) {
        String tabId = tabWidget.path("id").asText("");
        JsonNode tabs = tabWidget.path("config").path("tabs");
        if (!tabs.isArray()) {
            return;
        }
        String activeKey = activeTabByWidget.getOrDefault(tabId, tabs.isEmpty() ? "" : tabs.get(0).path("key").asText(""));
        for (JsonNode tab : tabs) {
            String key = tab.path("key").asText("");
            JsonNode paneWidgets = tab.path("widgets");
            if (key.equals(activeKey)) {
                scanActivePaneForNestedTabs(paneWidgets, activeTabByWidget, hidden);
            } else {
                hideWidgetsInPane(paneWidgets, hidden);
            }
        }
    }

    private static void scanActivePaneForNestedTabs(
            JsonNode widgets,
            Map<String, String> activeTabByWidget,
            Set<String> hidden) {
        if (!widgets.isArray()) {
            return;
        }
        for (JsonNode w : widgets) {
            if ("tab".equals(w.path("type").asText())) {
                processTabWidget(w, activeTabByWidget, hidden);
            }
        }
    }

    /** 非激活页签内全部 widget（嵌套 Tab 整棵隐藏） */
    private static void hideWidgetsInPane(JsonNode widgets, Set<String> hidden) {
        if (!widgets.isArray()) {
            return;
        }
        for (JsonNode child : widgets) {
            if ("tab".equals(child.path("type").asText())) {
                hideTabSubtree(child, hidden);
            } else {
                String id = child.path("id").asText("").trim();
                if (!id.isBlank()) {
                    hidden.add(id);
                }
            }
        }
    }

    private static void hideTabSubtree(JsonNode tabWidget, Set<String> hidden) {
        JsonNode tabs = tabWidget.path("config").path("tabs");
        if (!tabs.isArray()) {
            return;
        }
        for (JsonNode tab : tabs) {
            JsonNode nested = tab.path("widgets");
            if (!nested.isArray()) {
                continue;
            }
            for (JsonNode child : nested) {
                if ("tab".equals(child.path("type").asText())) {
                    hideTabSubtree(child, hidden);
                } else {
                    String id = child.path("id").asText("").trim();
                    if (!id.isBlank()) {
                        hidden.add(id);
                    }
                }
            }
        }
    }

    private static void collectVisibleChartWidgetIds(JsonNode widgets, Set<String> hidden, Set<String> out) {
        if (!widgets.isArray()) {
            return;
        }
        for (JsonNode w : widgets) {
            String type = w.path("type").asText("");
            String id = w.path("id").asText("").trim();
            if ("chart".equals(type) && !id.isBlank() && !hidden.contains(id)) {
                out.add(id);
            }
            if ("tab".equals(type)) {
                JsonNode tabs = w.path("config").path("tabs");
                if (tabs.isArray()) {
                    for (JsonNode tab : tabs) {
                        collectVisibleChartWidgetIds(tab.path("widgets"), hidden, out);
                    }
                }
            }
        }
    }

    /** 当前画布 + Tab 可见性下的 filter widget id 集合 */
    public static Set<String> resolveVisibleFilterWidgetIds(
            JsonNode layout,
            Map<String, String> tabActiveKeys,
            Integer viewportWidth,
            String layoutMode) {
        if (layout == null || layout.isNull()) {
            return Set.of();
        }
        JsonNode roots = viewerRootWidgets(layout, viewportWidth, layoutMode);
        Map<String, String> activeKeys = tabActiveKeys != null && !tabActiveKeys.isEmpty()
                ? tabActiveKeys
                : defaultTabActiveKeys(layout);
        Set<String> hidden = hiddenWidgetIdsByTab(roots, activeKeys);
        Set<String> visible = new HashSet<>();
        collectVisibleFilterWidgetIds(roots, hidden, visible);
        return visible;
    }

    private static void collectVisibleFilterWidgetIds(JsonNode widgets, Set<String> hidden, Set<String> out) {
        if (!widgets.isArray()) {
            return;
        }
        for (JsonNode w : widgets) {
            String type = w.path("type").asText("");
            String id = w.path("id").asText("").trim();
            if ("filter".equals(type) && !id.isBlank() && !hidden.contains(id)) {
                out.add(id);
            }
            if ("tab".equals(type)) {
                JsonNode tabs = w.path("config").path("tabs");
                if (tabs.isArray()) {
                    for (JsonNode tab : tabs) {
                        collectVisibleFilterWidgetIds(tab.path("widgets"), hidden, out);
                    }
                }
            }
        }
    }
}
