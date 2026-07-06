package com.easybi.server.service.dashboard;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.exception.BizException;
import com.easybi.server.validation.layout.DashboardConfigNormalizer;
import com.easybi.server.validation.layout.PublicLayoutSanitizer;
import com.easybi.server.validation.layout.DashboardSaveValidator;
import com.easybi.server.dto.ChartDto;
import com.easybi.server.dto.DashboardDetailResponse;
import com.easybi.server.dto.PublicChartDto;
import com.easybi.server.dto.PublicDashboardDetailResponse;
import com.easybi.server.entity.BiChart;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.entity.BiDashboardVersion;
import com.easybi.server.mapper.BiChartMapper;
import com.easybi.server.mapper.BiDashboardMapper;
import com.easybi.server.mapper.BiDashboardVersionMapper;
import com.easybi.server.realtime.DashboardEventPublisher;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.ResourceAccessService;
import com.easybi.server.service.ChartConfigValidationService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/** 仪表盘子服务共享：实体加载、校验、DTO 映射、事件通知。 */
@Component
public class DashboardSupport {

    private final BiDashboardMapper dashboardMapper;
    private final BiChartMapper chartMapper;
    private final BiDashboardVersionMapper versionMapper;
    private final ObjectMapper objectMapper;
    private final ChartConfigValidationService chartConfigValidation;
    private final ResourceAccessService resourceAccessService;
    private final DashboardEventPublisher dashboardEventPublisher;

    public DashboardSupport(BiDashboardMapper dashboardMapper,
                            BiChartMapper chartMapper,
                            BiDashboardVersionMapper versionMapper,
                            ObjectMapper objectMapper,
                            ChartConfigValidationService chartConfigValidation,
                            ResourceAccessService resourceAccessService,
                            DashboardEventPublisher dashboardEventPublisher) {
        this.dashboardMapper = dashboardMapper;
        this.chartMapper = chartMapper;
        this.versionMapper = versionMapper;
        this.objectMapper = objectMapper;
        this.chartConfigValidation = chartConfigValidation;
        this.resourceAccessService = resourceAccessService;
        this.dashboardEventPublisher = dashboardEventPublisher;
    }

    public BiDashboard require(String id) {
        BiDashboard d = dashboardMapper.selectOne(active()
                .eq(BiDashboard::getId, id));
        if (d == null) {
            throw new BizException(404, "Dashboard not found");
        }
        return d;
    }

    public BiDashboard requireDeleted(String id) {
        BiDashboard d = dashboardMapper.selectOne(new LambdaQueryWrapper<BiDashboard>()
                .eq(BiDashboard::getId, id)
                .isNotNull(BiDashboard::getDeletedAt));
        if (d == null) {
            throw new BizException(404, "Deleted dashboard not found in trash");
        }
        return d;
    }

    public LambdaQueryWrapper<BiDashboard> active() {
        return new LambdaQueryWrapper<BiDashboard>().isNull(BiDashboard::getDeletedAt);
    }

    public void purgePermanently(BiDashboard dashboard) {
        String id = dashboard.getId();
        chartMapper.delete(new LambdaQueryWrapper<BiChart>().eq(BiChart::getDashboardId, id));
        versionMapper.delete(new LambdaQueryWrapper<BiDashboardVersion>()
                .eq(BiDashboardVersion::getDashboardId, id));
        dashboardMapper.deleteById(id);
    }

    public DashboardDetailResponse toDetail(BiDashboard dashboard, List<BiChart> charts,
                                            boolean includeToken, boolean canEdit, boolean canResourceManage) {
        JsonNode layout = DashboardConfigNormalizer.normalizeLayout(
                parseJson(dashboard.getLayoutConfig()), objectMapper);
        List<ChartDto> chartDtos = charts.stream()
                .map(c -> {
                    DashboardConfigNormalizer.NormalizedChart norm = DashboardConfigNormalizer.normalizeChart(
                            c.getChartType(), parseJson(c.getConfig()), objectMapper);
                    return new ChartDto(
                            c.getId(),
                            c.getWidgetId(),
                            c.getDatasetId(),
                            norm.chartType(),
                            c.getTitle(),
                            norm.config());
                })
                .toList();
        return new DashboardDetailResponse(
                dashboard.getId(),
                dashboard.getName(),
                dashboard.getDescription(),
                dashboard.getVersion(),
                dashboard.published(),
                includeToken ? dashboard.getPublishToken() : null,
                layout,
                parseJson(dashboard.getThemeConfig()),
                chartDtos,
                canEdit,
                canResourceManage);
    }

    public PublicDashboardDetailResponse toPublicDetail(BiDashboard dashboard, List<BiChart> charts) {
        JsonNode layout = PublicLayoutSanitizer.redactForPublic(
                DashboardConfigNormalizer.normalizeLayout(
                        parseJson(dashboard.getLayoutConfig()), objectMapper));
        List<PublicChartDto> chartDtos = charts.stream()
                .map(c -> {
                    DashboardConfigNormalizer.NormalizedChart norm = DashboardConfigNormalizer.normalizeChart(
                            c.getChartType(), parseJson(c.getConfig()), objectMapper);
                    return new PublicChartDto(
                            c.getId(),
                            c.getWidgetId(),
                            norm.chartType(),
                            c.getTitle(),
                            norm.config());
                })
                .toList();
        return new PublicDashboardDetailResponse(
                dashboard.getId(),
                dashboard.getName(),
                dashboard.getDescription(),
                dashboard.getVersion(),
                dashboard.published(),
                layout,
                parseJson(dashboard.getThemeConfig()),
                chartDtos);
    }

    public JsonNode parseJson(String json) {
        String text = json != null && !json.isBlank() ? json : "{}";
        try {
            return objectMapper.readTree(text);
        } catch (JsonProcessingException e) {
            throw new BizException(400, "Invalid configuration JSON");
        }
    }

    public String defaultLayout() {
        return """
                {"grid":{"cols":12,"rowHeight":30,"compactType":"vertical","margin":[8,8]},"background":"#f5f5f5","widgets":[]}
                """;
    }

    public String currentUserId() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof EasyBiUserDetails d) {
            return d.getUserId();
        }
        return null;
    }

    public static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }

    public void notifyDashboardUpdated(BiDashboard dashboard, String trigger) {
        notifyDashboardUpdated(dashboard, trigger, null);
    }

    /**
     * @param publishTokenOverride 非 null 时向该公开 topic 广播（用于 unpublish/rotate 通知旧链接订阅方）
     */
    public void notifyDashboardUpdated(BiDashboard dashboard, String trigger, String publishTokenOverride) {
        String actorUserId = null;
        String actorUsername = null;
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof EasyBiUserDetails details) {
            actorUserId = details.getUserId();
            actorUsername = details.getUsername();
        }
        String publishToken = publishTokenOverride != null && !publishTokenOverride.isBlank()
                ? publishTokenOverride.trim()
                : (dashboard.published() ? dashboard.getPublishToken() : null);
        dashboardEventPublisher.publishUpdated(
                dashboard.getId(),
                dashboard.getVersion(),
                trigger,
                actorUserId,
                actorUsername,
                publishToken);
    }

    public void validateChartDtoBeforeNormalize(ChartDto dto) {
        if (dto.chartType() == null || dto.chartType().isBlank()) {
            throw new BizException(400, "chartType is required");
        }
        JsonNode config = dto.config();
        if (config == null || config.isNull()) {
            throw new BizException(400, "Chart config is required");
        }
        if (config.has("chartType") && !dto.chartType().equals(config.path("chartType").asText())) {
            throw new BizException(400, "config.chartType must match chartType");
        }
        DashboardSaveValidator.validateForeignChartFields(config, dto.chartType());
    }

    public void validateChartType(ChartDto dto) {
        if (dto.datasetId() == null || dto.datasetId().isBlank()) {
            throw new BizException(400, "datasetId is required");
        }
        JsonNode config = dto.config();
        if (config == null || config.isNull()) {
            throw new BizException(400, "Chart config is required");
        }
        DashboardSaveValidator.validateChartConfig(config);
        resourceAccessService.requireDatasetView(dto.datasetId());
        chartConfigValidation.validateAndGetAllowed(dto.datasetId(), dto.chartType(), config);
    }

    public void validateLayoutChartRefs(JsonNode layout, List<ChartDto> charts) {
        if (charts == null || charts.isEmpty()) {
            return;
        }
        Set<String> chartIds = charts.stream()
                .map(ChartDto::id)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        validateChartWidgetsInArray(layout.path("widgets"), chartIds);
        validateChartWidgetsInArray(layout.path("mobile").path("widgets"), chartIds);
    }

    /** charts[] 中每条记录须在 layout 中有 chart widget 引用 */
    public void validateChartsReferencedInLayout(JsonNode layout, List<ChartDto> charts) {
        if (charts == null || charts.isEmpty()) {
            return;
        }
        Set<String> layoutChartRefIds = new java.util.HashSet<>();
        collectLayoutChartRefIds(layout.path("widgets"), layoutChartRefIds);
        collectLayoutChartRefIds(layout.path("mobile").path("widgets"), layoutChartRefIds);
        for (ChartDto chart : charts) {
            String id = chart.id();
            if (id != null && !id.isBlank() && !layoutChartRefIds.contains(id)) {
                throw new BizException(400, "Chart is not referenced in layout: " + id);
            }
        }
    }

    /** layout patch 后删除 DB 中无 widget 引用的 orphan charts，返回剩余 chart DTO */
    public List<ChartDto> reconcileOrphanChartsAfterLayoutPatch(String dashboardId, JsonNode layout) {
        Set<String> layoutChartRefIds = new java.util.HashSet<>();
        collectLayoutChartRefIds(layout.path("widgets"), layoutChartRefIds);
        collectLayoutChartRefIds(layout.path("mobile").path("widgets"), layoutChartRefIds);
        List<BiChart> existing = chartMapper().selectList(
                new LambdaQueryWrapper<BiChart>().eq(BiChart::getDashboardId, dashboardId));
        for (BiChart chart : existing) {
            if (!layoutChartRefIds.contains(chart.getId())) {
                chartMapper().deleteById(chart.getId());
            }
        }
        List<BiChart> remaining = chartMapper().selectList(
                new LambdaQueryWrapper<BiChart>().eq(BiChart::getDashboardId, dashboardId));
        return remaining.stream()
                .map(c -> new ChartDto(c.getId(), c.getWidgetId(), c.getDatasetId(), c.getChartType(), c.getTitle(),
                        parseJson(c.getConfig())))
                .toList();
    }

    private void collectLayoutChartRefIds(JsonNode widgets, Set<String> out) {
        if (!widgets.isArray()) {
            return;
        }
        for (JsonNode w : widgets) {
            if ("chart".equals(w.path("type").asText())) {
                String refId = w.path("refId").asText("").trim();
                if (!refId.isBlank()) {
                    out.add(refId);
                }
            }
            if ("tab".equals(w.path("type").asText())) {
                JsonNode tabs = w.path("config").path("tabs");
                if (tabs.isArray()) {
                    for (JsonNode tab : tabs) {
                        collectLayoutChartRefIds(tab.path("widgets"), out);
                    }
                }
            }
        }
    }

    private void validateChartWidgetsInArray(JsonNode widgets, Set<String> chartIds) {
        if (!widgets.isArray()) {
            return;
        }
        for (JsonNode w : widgets) {
            if ("chart".equals(w.path("type").asText())) {
                String refId = w.path("refId").asText("").trim();
                if (refId.isBlank() || !chartIds.contains(refId)) {
                    throw new BizException(400, "Layout chart widget refId must reference an existing chart id");
                }
            }
            if ("tab".equals(w.path("type").asText())) {
                JsonNode tabs = w.path("config").path("tabs");
                if (tabs.isArray()) {
                    for (JsonNode tab : tabs) {
                        validateChartWidgetsInArray(tab.path("widgets"), chartIds);
                    }
                }
            }
        }
    }

    public void validateNormalizedLayout(JsonNode layout) {
        validateFiltersInWidgets(layout.path("widgets"));
        validateFiltersInWidgets(layout.path("mobile").path("widgets"));
    }

    private void validateFiltersInWidgets(JsonNode widgets) {
        if (!widgets.isArray()) {
            return;
        }
        for (JsonNode w : widgets) {
            if ("filter".equals(w.path("type").asText()) && w.path("config").isObject()) {
                JsonNode config = w.path("config");
                DashboardSaveValidator.validateFilterConfig(config);
                String datasetId = config.path("datasetId").asText("").trim();
                if (!datasetId.isBlank()) {
                    resourceAccessService.requireDatasetView(datasetId);
                }
            }
            if ("tab".equals(w.path("type").asText())) {
                JsonNode tabs = w.path("config").path("tabs");
                if (tabs.isArray()) {
                    for (JsonNode tab : tabs) {
                        validateFiltersInWidgets(tab.path("widgets"));
                    }
                }
            }
        }
    }

    public BiDashboardMapper dashboardMapper() {
        return dashboardMapper;
    }

    public BiChartMapper chartMapper() {
        return chartMapper;
    }

    public BiDashboardVersionMapper versionMapper() {
        return versionMapper;
    }

    public ObjectMapper objectMapper() {
        return objectMapper;
    }
}
