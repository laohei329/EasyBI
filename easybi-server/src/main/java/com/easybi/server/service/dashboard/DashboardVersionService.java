package com.easybi.server.service.dashboard;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.exception.BizException;
import com.easybi.server.validation.layout.DashboardConfigNormalizer;
import com.easybi.server.validation.layout.LayoutConfigValidator;
import com.easybi.server.validation.layout.ThemeConfigValidator;
import com.easybi.server.audit.Audited;
import com.easybi.server.dto.ChartDto;
import com.easybi.server.dto.DashboardVersionSummary;
import com.easybi.server.dto.VersionResponse;
import com.easybi.server.entity.BiChart;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.entity.BiDashboardVersion;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.service.query.QueryCacheInvalidator;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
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
public class DashboardVersionService {

    private static final Logger log = LoggerFactory.getLogger(DashboardVersionService.class);

    private final DashboardSupport support;
    private final DashboardAccessPolicy dashboardAccessPolicy;
    private final QueryCacheInvalidator queryCacheInvalidator;

    public DashboardVersionService(DashboardSupport support,
                                   DashboardAccessPolicy dashboardAccessPolicy,
                                   QueryCacheInvalidator queryCacheInvalidator) {
        this.support = support;
        this.dashboardAccessPolicy = dashboardAccessPolicy;
        this.queryCacheInvalidator = queryCacheInvalidator;
    }

    public List<DashboardVersionSummary> listVersions(String id) {
        dashboardAccessPolicy.requireManage(id);
        return support.versionMapper().selectList(new LambdaQueryWrapper<BiDashboardVersion>()
                        .eq(BiDashboardVersion::getDashboardId, id)
                        .orderByDesc(BiDashboardVersion::getVersion))
                .stream()
                .map(v -> new DashboardVersionSummary(
                        v.getId(), v.getVersion(), v.getCreatedBy(), v.getCreatedAt()))
                .toList();
    }

    @Transactional
    @Audited(action = "dashboard.rollback", resourceType = "dashboard", resourceId = "#id")
    public VersionResponse rollback(String id, int targetVersion) {
        BiDashboard dashboard = dashboardAccessPolicy.requireManage(id);
        BiDashboardVersion ver = support.versionMapper().selectOne(new LambdaQueryWrapper<BiDashboardVersion>()
                .eq(BiDashboardVersion::getDashboardId, id)
                .eq(BiDashboardVersion::getVersion, targetVersion));
        if (ver == null) {
            throw new BizException(404, "Version not found");
        }
        try {
            JsonNode snapshot = support.objectMapper().readTree(ver.getSnapshot());
            if (!snapshot.has("layoutConfig") || snapshot.get("layoutConfig").isNull()) {
                throw new BizException(400, "Invalid snapshot: missing layoutConfig");
            }
            if (!snapshot.has("charts") || !snapshot.get("charts").isArray()) {
                throw new BizException(400, "Invalid snapshot: missing charts");
            }
            dashboard.setName(snapshot.path("name").asText(dashboard.getName()));
            dashboard.setDescription(snapshot.path("description").asText());
            JsonNode rawLayout = snapshot.get("layoutConfig");
            JsonNode normLayout = DashboardConfigNormalizer.normalizeLayout(rawLayout, support.objectMapper());
            LayoutConfigValidator.validate(normLayout);
            support.validateNormalizedLayout(normLayout);
            List<ChartDto> rolledCharts = new ArrayList<>();
            JsonNode charts = snapshot.path("charts");
            if (charts.isArray()) {
                for (JsonNode c : charts) {
                    String chartId = c.path("id").asText("");
                    if (chartId.isBlank()) {
                        chartId = UUID.randomUUID().toString();
                    }
                    rolledCharts.add(new ChartDto(
                            chartId,
                            c.path("widgetId").asText(),
                            c.path("datasetId").asText(null),
                            c.path("chartType").asText(),
                            c.path("title").asText(null),
                            c.path("config")));
                }
            }
            support.validateLayoutChartRefs(normLayout, rolledCharts);
            dashboard.setLayoutConfig(normLayout.toString());
            if (snapshot.has("themeConfig") && !snapshot.get("themeConfig").isNull()) {
                JsonNode theme = snapshot.get("themeConfig");
                ThemeConfigValidator.validate(theme);
                dashboard.setThemeConfig(theme.toString());
            }
            int expectedVersion = dashboard.getVersion();
            dashboard.setVersion(expectedVersion + 1);
            dashboard.setUpdatedAt(LocalDateTime.now());
            int rows = support.dashboardMapper().update(dashboard, new com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper<BiDashboard>()
                    .eq(BiDashboard::getId, id)
                    .eq(BiDashboard::getVersion, expectedVersion));
            if (rows == 0) {
                throw new BizException(409, "Dashboard version conflict");
            }

            Set<String> incomingIds = rolledCharts.stream()
                    .map(ChartDto::id)
                    .filter(Objects::nonNull)
                    .collect(Collectors.toSet());
            List<BiChart> existingCharts = support.chartMapper().selectList(
                    new LambdaQueryWrapper<BiChart>().eq(BiChart::getDashboardId, id));
            for (BiChart old : existingCharts) {
                if (!incomingIds.contains(old.getId())) {
                    support.chartMapper().deleteById(old.getId());
                }
            }
            if (charts.isArray()) {
                for (JsonNode c : charts) {
                    String chartId = c.path("id").asText("");
                    if (chartId.isBlank()) {
                        chartId = UUID.randomUUID().toString();
                    }
                    String datasetId = c.path("datasetId").asText(null);
                    String chartType = c.path("chartType").asText();
                    JsonNode configNode = c.path("config");
                    if (configNode.isMissingNode() || configNode.isNull()) {
                        throw new BizException(400, "Invalid snapshot: chart missing config");
                    }
                    if (datasetId == null || datasetId.isBlank()) {
                        throw new BizException(400, "Invalid snapshot: chart missing datasetId");
                    }
                    ChartDto snapshotChart = new ChartDto(
                            chartId, c.path("widgetId").asText(), datasetId, chartType,
                            c.path("title").asText(null), configNode);
                    support.validateChartDtoBeforeNormalize(snapshotChart);
                    DashboardConfigNormalizer.NormalizedChart norm = DashboardConfigNormalizer.normalizeChart(
                            chartType, configNode, support.objectMapper());
                    ChartDto normalized = new ChartDto(
                            chartId, snapshotChart.widgetId(), datasetId, norm.chartType(),
                            snapshotChart.title(), norm.config());
                    support.validateChartType(normalized);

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
                    chart.setConfig(normalized.config().toString());
                    chart.setUpdatedAt(LocalDateTime.now());
                    if (isNew) {
                        support.chartMapper().insert(chart);
                    } else {
                        support.chartMapper().updateById(chart);
                    }
                }
            }
            VersionResponse response = new VersionResponse(id, dashboard.getVersion());
            queryCacheInvalidator.evictAfterDashboardMutation(rolledCharts);
            support.notifyDashboardUpdated(dashboard, "rollback");
            return response;
        } catch (BizException e) {
            throw e;
        } catch (JsonProcessingException e) {
            throw new BizException(400, "Rollback failed: invalid snapshot JSON");
        } catch (Exception e) {
            log.error("Rollback failed for dashboard {}", id, e);
            throw new BizException(500, "Rollback failed");
        }
    }

    public void saveVersionSnapshot(BiDashboard dashboard) {
        List<BiChart> charts = support.chartMapper().selectList(
                new LambdaQueryWrapper<BiChart>().eq(BiChart::getDashboardId, dashboard.getId()));
        ObjectNode snapshot = support.objectMapper().createObjectNode();
        snapshot.put("name", dashboard.getName());
        snapshot.put("description", dashboard.getDescription());
        snapshot.set("layoutConfig", support.parseJson(dashboard.getLayoutConfig()));
        snapshot.set("themeConfig", support.parseJson(dashboard.getThemeConfig()));
        var chartsNode = snapshot.putArray("charts");
        for (BiChart c : charts) {
            ObjectNode node = chartsNode.addObject();
            node.put("id", c.getId());
            node.put("widgetId", c.getWidgetId());
            node.put("datasetId", c.getDatasetId());
            node.put("chartType", c.getChartType());
            node.put("title", c.getTitle());
            node.set("config", support.parseJson(c.getConfig()));
        }
        BiDashboardVersion ver = new BiDashboardVersion();
        ver.setId(UUID.randomUUID().toString());
        ver.setDashboardId(dashboard.getId());
        ver.setVersion(dashboard.getVersion());
        ver.setSnapshot(snapshot.toString());
        ver.setCreatedBy(support.currentUserId());
        ver.setCreatedAt(LocalDateTime.now());
        support.versionMapper().insert(ver);
    }
}
