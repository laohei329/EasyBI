package com.easybi.server.service.dashboard;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.easybi.common.exception.BizException;
import com.easybi.server.validation.layout.DashboardConfigNormalizer;
import com.easybi.server.validation.layout.LayoutConfigValidator;
import com.easybi.server.validation.layout.ThemeConfigValidator;
import com.easybi.server.audit.Audited;
import com.easybi.server.dto.*;
import com.easybi.server.entity.BiChart;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.security.UserContextService;
import com.easybi.server.service.query.QueryCacheInvalidator;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class DashboardCrudService {

    private final DashboardSupport support;
    private final DashboardAccessPolicy dashboardAccessPolicy;
    private final UserContextService userContextService;
    private final QueryCacheInvalidator queryCacheInvalidator;

    public DashboardCrudService(DashboardSupport support,
                                DashboardAccessPolicy dashboardAccessPolicy,
                                UserContextService userContextService,
                                QueryCacheInvalidator queryCacheInvalidator) {
        this.support = support;
        this.dashboardAccessPolicy = dashboardAccessPolicy;
        this.userContextService = userContextService;
        this.queryCacheInvalidator = queryCacheInvalidator;
    }

    public List<DashboardSummary> list() {
        return support.dashboardMapper().selectList(support.active().orderByDesc(BiDashboard::getCreatedAt)).stream()
                .filter(dashboardAccessPolicy::canList)
                .map(d -> {
                    boolean canEdit = dashboardAccessPolicy.canEdit(d);
                    boolean canResourceManage = dashboardAccessPolicy.canResourceManage(d);
                    String publishUrl = d.published() && canResourceManage ? d.getPublishUrl() : null;
                    return new DashboardSummary(
                            d.getId(), d.getName(), d.getDescription(), d.getVersion(),
                            d.published(), canEdit, canResourceManage, publishUrl);
                })
                .toList();
    }

    public DashboardDetailResponse get(String id) {
        BiDashboard dashboard = dashboardAccessPolicy.requireView(id);
        List<BiChart> charts = support.chartMapper().selectList(
                new LambdaQueryWrapper<BiChart>().eq(BiChart::getDashboardId, id));
        boolean canEdit = dashboardAccessPolicy.canEdit(dashboard);
        boolean canResourceManage = dashboardAccessPolicy.canResourceManage(dashboard);
        return support.toDetail(dashboard, charts, canResourceManage, canEdit, canResourceManage);
    }

    /** 公开 metadata（dashboard 已由 token 校验加载，避免重复查库）。 */
    public PublicDashboardDetailResponse getPublicDetail(BiDashboard dashboard) {
        List<BiChart> charts = support.chartMapper().selectList(
                new LambdaQueryWrapper<BiChart>().eq(BiChart::getDashboardId, dashboard.getId()));
        return support.toPublicDetail(dashboard, charts);
    }

    @Transactional
    @Audited(action = "dashboard.create", resourceType = "dashboard", resourceId = "#result.id()")
    public VersionResponse create(DashboardCreateRequest request) {
        BiDashboard d = new BiDashboard();
        d.setId(UUID.randomUUID().toString());
        d.setName(request.name());
        d.setDescription(request.description());
        d.setVersion(1);
        d.setLayoutConfig(support.defaultLayout());
        d.setThemeConfig("{}");
        d.setIsPublished(0);
        d.setPermissionType("private");
        d.setCreatedBy(support.currentUserId());
        d.setCreatedAt(LocalDateTime.now());
        d.setUpdatedAt(LocalDateTime.now());
        support.dashboardMapper().insert(d);
        return new VersionResponse(d.getId(), d.getVersion());
    }

    @Transactional
    @Audited(action = "dashboard.save", resourceType = "dashboard", resourceId = "#id")
    public VersionResponse save(String id, DashboardSaveRequest request) {
        BiDashboard dashboard = dashboardAccessPolicy.requireEdit(id);
        if (!Objects.equals(dashboard.getVersion(), request.version())) {
            throw new BizException(409, "Dashboard version conflict");
        }
        int expectedVersion = request.version();
        var objectMapper = support.objectMapper();
        JsonNode normalizedLayout = DashboardConfigNormalizer.normalizeLayout(request.layoutConfig(), objectMapper);
        LayoutConfigValidator.validate(normalizedLayout);
        support.validateNormalizedLayout(normalizedLayout);
        support.validateLayoutChartRefs(normalizedLayout, request.charts());
        support.validateChartsReferencedInLayout(normalizedLayout, request.charts());

        List<ChartDto> normalizedCharts = new ArrayList<>();
        if (request.charts() != null) {
            for (ChartDto dto : request.charts()) {
                support.validateChartDtoBeforeNormalize(dto);
                DashboardConfigNormalizer.NormalizedChart norm = DashboardConfigNormalizer.normalizeChart(
                        dto.chartType(), dto.config(), objectMapper);
                normalizedCharts.add(new ChartDto(
                        dto.id(), dto.widgetId(), dto.datasetId(), norm.chartType(), dto.title(), norm.config()));
            }
        }
        dashboard.setName(request.name());
        dashboard.setDescription(request.description());
        dashboard.setLayoutConfig(normalizedLayout.toString());
        if (request.themeConfig() != null) {
            ThemeConfigValidator.validate(request.themeConfig());
            dashboard.setThemeConfig(request.themeConfig().toString());
        }
        dashboard.setVersion(expectedVersion + 1);
        dashboard.setUpdatedAt(LocalDateTime.now());
        int rows = support.dashboardMapper().update(dashboard, new LambdaUpdateWrapper<BiDashboard>()
                .eq(BiDashboard::getId, id)
                .eq(BiDashboard::getVersion, expectedVersion));
        if (rows == 0) {
            throw new BizException(409, "Dashboard version conflict");
        }

        List<BiChart> existing = support.chartMapper().selectList(
                new LambdaQueryWrapper<BiChart>().eq(BiChart::getDashboardId, id));
        Set<String> incomingIds = request.charts() == null ? Set.of() :
                request.charts().stream().map(ChartDto::id).filter(Objects::nonNull).collect(Collectors.toSet());

        for (BiChart old : existing) {
            if (!incomingIds.contains(old.getId())) {
                support.chartMapper().deleteById(old.getId());
            }
        }

        if (request.charts() != null) {
            for (ChartDto normalized : normalizedCharts) {
                support.validateChartType(normalized);
                String chartId = normalized.id() != null ? normalized.id() : UUID.randomUUID().toString();
                BiChart chart = support.chartMapper().selectById(chartId);
                boolean isNew = chart == null;
                if (isNew) {
                    chart = new BiChart();
                    chart.setId(chartId);
                    chart.setDashboardId(id);
                    chart.setCreatedAt(LocalDateTime.now());
                } else if (!id.equals(chart.getDashboardId())) {
                    throw new BizException(400, "Chart does not belong to this dashboard");
                }
                chart.setWidgetId(normalized.widgetId());
                chart.setDatasetId(normalized.datasetId());
                chart.setChartType(normalized.chartType());
                chart.setTitle(normalized.title());
                chart.setConfig(normalized.config() != null ? normalized.config().toString() : "{}");
                chart.setUpdatedAt(LocalDateTime.now());
                if (isNew) {
                    support.chartMapper().insert(chart);
                } else {
                    support.chartMapper().updateById(chart);
                }
            }
        }
        VersionResponse response = new VersionResponse(id, dashboard.getVersion());
        queryCacheInvalidator.evictAfterDashboardMutation(normalizedCharts);
        support.notifyDashboardUpdated(dashboard, "save");
        return response;
    }

    @Transactional
    @Audited(action = "dashboard.delete", resourceType = "dashboard", resourceId = "#id")
    public void delete(String id) {
        BiDashboard dashboard = dashboardAccessPolicy.requireManage(id);
        String previousPublishToken = null;
        List<ChartDto> chartsForEvict = support.chartMapper().selectList(
                        new LambdaQueryWrapper<BiChart>().eq(BiChart::getDashboardId, id))
                .stream()
                .map(c -> new ChartDto(c.getId(), c.getWidgetId(), c.getDatasetId(), c.getChartType(),
                        c.getTitle(), support.parseJson(c.getConfig())))
                .toList();
        if (dashboard.published()) {
            previousPublishToken = com.easybi.server.validation.security.PublishTokenHasher
                    .toNotifyPlainToken(dashboard.getPublishToken());
            dashboard.setIsPublished(0);
            dashboard.setPublishToken(null);
            dashboard.setPublishTokenExpiresAt(null);
            dashboard.setPublishUrl(null);
        }
        dashboard.setDeletedAt(LocalDateTime.now());
        dashboard.setUpdatedAt(LocalDateTime.now());
        support.dashboardMapper().updateById(dashboard);
        queryCacheInvalidator.evictAfterDashboardMutation(chartsForEvict);
        if (previousPublishToken != null && !previousPublishToken.isBlank()) {
            support.notifyDashboardUpdated(dashboard, "delete", previousPublishToken);
        }
    }

    @Transactional
    @Audited(action = "dashboard.patchLayout", resourceType = "dashboard", resourceId = "#id")
    public VersionResponse patchLayout(String id, DashboardLayoutPatchRequest request) {
        BiDashboard dashboard = dashboardAccessPolicy.requireEdit(id);
        if (!Objects.equals(dashboard.getVersion(), request.version())) {
            throw new BizException(409, "Dashboard version conflict");
        }
        int expectedVersion = request.version();
        JsonNode normalizedLayout = DashboardConfigNormalizer.normalizeLayout(
                request.layoutConfig(), support.objectMapper());
        LayoutConfigValidator.validate(normalizedLayout);
        support.validateNormalizedLayout(normalizedLayout);
        List<BiChart> charts = support.chartMapper().selectList(
                new LambdaQueryWrapper<BiChart>().eq(BiChart::getDashboardId, id));
        List<ChartDto> chartDtos = charts.stream()
                .map(c -> new ChartDto(c.getId(), c.getWidgetId(), c.getDatasetId(), c.getChartType(), c.getTitle(),
                        support.parseJson(c.getConfig())))
                .toList();
        support.validateLayoutChartRefs(normalizedLayout, chartDtos);
        List<ChartDto> chartsAfterReconcile = support.reconcileOrphanChartsAfterLayoutPatch(id, normalizedLayout);
        dashboard.setLayoutConfig(normalizedLayout.toString());
        dashboard.setVersion(expectedVersion + 1);
        dashboard.setUpdatedAt(LocalDateTime.now());
        int rows = support.dashboardMapper().update(dashboard, new LambdaUpdateWrapper<BiDashboard>()
                .eq(BiDashboard::getId, id)
                .eq(BiDashboard::getVersion, expectedVersion));
        if (rows == 0) {
            throw new BizException(409, "Dashboard version conflict");
        }
        queryCacheInvalidator.evictAfterDashboardMutation(chartsAfterReconcile);
        support.notifyDashboardUpdated(dashboard, "patchLayout");
        return new VersionResponse(id, dashboard.getVersion());
    }
}
