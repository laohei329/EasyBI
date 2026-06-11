package com.easybi.server.service.dashboard;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.easybi.common.exception.BizException;
import com.easybi.server.validation.layout.DashboardConfigNormalizer;
import com.easybi.server.validation.layout.LayoutConfigValidator;
import com.easybi.server.validation.layout.ThemeConfigValidator;
import com.easybi.server.audit.Audited;
import com.easybi.server.constants.CategoryTypes;
import com.easybi.server.dto.*;
import com.easybi.server.entity.BiChart;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.security.UserContextService;
import com.easybi.server.service.CategoryService;
import com.easybi.server.service.PublishedDashboardAccess;
import com.easybi.server.service.query.QueryCacheInvalidator;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class DashboardCrudService {

    private final DashboardSupport support;
    private final DashboardAccessPolicy dashboardAccessPolicy;
    private final PermissionChecker permissionChecker;
    private final UserContextService userContextService;
    private final CategoryService categoryService;
    private final PublishedDashboardAccess publishedDashboardAccess;
    private final QueryCacheInvalidator queryCacheInvalidator;

    public DashboardCrudService(DashboardSupport support,
                                DashboardAccessPolicy dashboardAccessPolicy,
                                PermissionChecker permissionChecker,
                                UserContextService userContextService,
                                CategoryService categoryService,
                                PublishedDashboardAccess publishedDashboardAccess,
                                QueryCacheInvalidator queryCacheInvalidator) {
        this.support = support;
        this.dashboardAccessPolicy = dashboardAccessPolicy;
        this.permissionChecker = permissionChecker;
        this.userContextService = userContextService;
        this.categoryService = categoryService;
        this.publishedDashboardAccess = publishedDashboardAccess;
        this.queryCacheInvalidator = queryCacheInvalidator;
    }

    public List<DashboardSummary> list() {
        String tenantId = userContextService.currentTenantId();
        return support.dashboardMapper().selectList(support.active().eq(BiDashboard::getTenantId, tenantId)
                        .orderByDesc(BiDashboard::getCreatedAt)).stream()
                .filter(dashboardAccessPolicy::canList)
                .map(d -> new DashboardSummary(
                        d.getId(), d.getName(), d.getDescription(), d.getCategoryId(), d.getVersion(),
                        d.published(), support.parsePublishRequireAuth(d)))
                .toList();
    }

    public DashboardDetailResponse get(String id) {
        BiDashboard dashboard = dashboardAccessPolicy.requireView(id);
        List<BiChart> charts = support.chartMapper().selectList(
                new LambdaQueryWrapper<BiChart>().eq(BiChart::getDashboardId, id));
        return support.toDetail(dashboard, charts, permissionChecker.hasPermission("dashboard:manage"));
    }

    public DashboardDetailResponse getByPublishToken(String publishToken) {
        BiDashboard dashboard = publishedDashboardAccess.requireByPublishToken(publishToken);
        List<BiChart> charts = support.chartMapper().selectList(
                new LambdaQueryWrapper<BiChart>().eq(BiChart::getDashboardId, dashboard.getId()));
        return support.toDetail(dashboard, charts, false);
    }

    @Transactional
    @Audited(action = "dashboard.create", resourceType = "dashboard", resourceId = "#result.id()")
    public VersionResponse create(DashboardCreateRequest request) {
        BiDashboard d = new BiDashboard();
        d.setId(UUID.randomUUID().toString());
        d.setTenantId(userContextService.currentTenantId());
        d.setName(request.name());
        d.setDescription(request.description());
        categoryService.requireCategoryForType(request.categoryId(), CategoryTypes.DASHBOARD);
        d.setCategoryId(DashboardSupport.blankToNull(request.categoryId()));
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
        BiDashboard dashboard = dashboardAccessPolicy.requireManage(id);
        if (!Objects.equals(dashboard.getVersion(), request.version())) {
            throw new BizException(409, "Dashboard version conflict");
        }
        int expectedVersion = request.version();
        var objectMapper = support.objectMapper();
        JsonNode normalizedLayout = DashboardConfigNormalizer.normalizeLayout(request.layoutConfig(), objectMapper);
        LayoutConfigValidator.validate(normalizedLayout);
        support.validateNormalizedLayout(normalizedLayout);
        support.validateLayoutChartRefs(normalizedLayout, request.charts());
        dashboard.setName(request.name());
        dashboard.setDescription(request.description());
        categoryService.requireCategoryForType(request.categoryId(), CategoryTypes.DASHBOARD);
        dashboard.setCategoryId(DashboardSupport.blankToNull(request.categoryId()));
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
            for (ChartDto dto : request.charts()) {
                support.validateChartDtoBeforeNormalize(dto);
                DashboardConfigNormalizer.NormalizedChart norm = DashboardConfigNormalizer.normalizeChart(
                        dto.chartType(), dto.config(), objectMapper);
                ChartDto normalized = new ChartDto(
                        dto.id(), dto.widgetId(), dto.datasetId(), norm.chartType(), dto.title(), norm.config());
                support.validateChartType(normalized);
                String chartId = dto.id() != null ? dto.id() : UUID.randomUUID().toString();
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
        queryCacheInvalidator.evictAfterDashboardMutation(dashboard.getTenantId(), request.charts());
        support.notifyDashboardUpdated(dashboard, "save");
        return response;
    }

    @Transactional
    @Audited(action = "dashboard.delete", resourceType = "dashboard", resourceId = "#id")
    public void delete(String id) {
        BiDashboard dashboard = dashboardAccessPolicy.requireManage(id);
        if (dashboard.published()) {
            dashboard.setIsPublished(0);
            dashboard.setPublishToken(null);
            dashboard.setPublishTokenExpiresAt(null);
            dashboard.setPublishUrl(null);
        }
        dashboard.setDeletedAt(LocalDateTime.now());
        dashboard.setUpdatedAt(LocalDateTime.now());
        support.dashboardMapper().updateById(dashboard);
    }

    @Transactional
    @Audited(action = "dashboard.patchLayout", resourceType = "dashboard", resourceId = "#id")
    public VersionResponse patchLayout(String id, DashboardLayoutPatchRequest request) {
        BiDashboard dashboard = dashboardAccessPolicy.requireManage(id);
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
        dashboard.setLayoutConfig(normalizedLayout.toString());
        dashboard.setVersion(expectedVersion + 1);
        dashboard.setUpdatedAt(LocalDateTime.now());
        int rows = support.dashboardMapper().update(dashboard, new LambdaUpdateWrapper<BiDashboard>()
                .eq(BiDashboard::getId, id)
                .eq(BiDashboard::getVersion, expectedVersion));
        if (rows == 0) {
            throw new BizException(409, "Dashboard version conflict");
        }
        queryCacheInvalidator.evictAfterDashboardMutation(dashboard.getTenantId(), chartDtos);
        return new VersionResponse(id, dashboard.getVersion());
    }
}
