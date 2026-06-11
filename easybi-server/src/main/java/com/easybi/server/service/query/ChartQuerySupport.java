package com.easybi.server.service.query;

import com.easybi.common.constants.ChartTypes;
import com.easybi.common.exception.BizException;
import com.easybi.query.BaseSqlResolver;
import com.easybi.query.ChartQueryRequest;
import com.easybi.query.ChartQueryResult;
import com.easybi.query.JoinRelation;
import com.easybi.server.entity.BiChart;
import com.easybi.server.entity.BiDataset;
import com.easybi.server.service.DatasetService;
import com.easybi.server.service.QueryAuditService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

/** 图表查询共享：请求构建、JSON 解析、审计、配置合并。 */
@Component
public class ChartQuerySupport {

    private final ObjectMapper objectMapper;
    private final BaseSqlResolver baseSqlResolver;
    private final DatasetService datasetService;
    private final QueryAuditService queryAuditService;

    public ChartQuerySupport(ObjectMapper objectMapper,
                             BaseSqlResolver baseSqlResolver,
                             DatasetService datasetService,
                             QueryAuditService queryAuditService) {
        this.objectMapper = objectMapper;
        this.baseSqlResolver = baseSqlResolver;
        this.datasetService = datasetService;
        this.queryAuditService = queryAuditService;
    }

    public ChartQueryRequest buildRequest(String chartId, String datasetId, String chartType, JsonNode config) {
        String resolved = resolveChartType(chartType, config);
        return new ChartQueryRequest(chartId, datasetId, resolved, config);
    }

    public String resolveChartType(String entityChartType, JsonNode config) {
        String configType = config != null && config.has("chartType") ? config.get("chartType").asText("") : "";
        return ChartTypes.resolveCanonical(entityChartType, configType);
    }

    public JsonNode parseJson(String json) {
        if (json == null || json.isBlank()) {
            throw new BizException(400, "Invalid configuration JSON");
        }
        try {
            return objectMapper.readTree(json);
        } catch (Exception e) {
            throw new BizException(400, "Invalid configuration JSON");
        }
    }

    public String resolveEnrichedBaseSql(BiDataset dataset) {
        List<JoinRelation> joinRelations = "join_model".equals(dataset.getDatasetType())
                ? datasetService.loadJoinRelations(dataset.getId())
                : List.of();
        JsonNode queryConfig = parseJson(dataset.getQueryConfig());
        return baseSqlResolver.resolve(
                dataset.getId(),
                dataset.getDatasetType(),
                queryConfig,
                joinRelations,
                dataset.getSchemaSnapshot());
    }

    public JsonNode resolveChartConfig(BiChart chart, Map<String, JsonNode> overrides) {
        if (overrides != null && overrides.containsKey(chart.getId())) {
            JsonNode draft = overrides.get(chart.getId());
            if (draft != null && !draft.isNull()) {
                return draft;
            }
        }
        return parseJson(chart.getConfig());
    }

    public JsonNode resolveExportChartConfig(
            BiChart chart,
            JsonNode configOverride,
            Map<String, JsonNode> chartConfigOverrides) {
        if (configOverride != null && !configOverride.isNull()) {
            return configOverride;
        }
        if (chartConfigOverrides != null && chartConfigOverrides.containsKey(chart.getId())) {
            JsonNode override = chartConfigOverrides.get(chart.getId());
            if (override != null && !override.isNull()) {
                return override;
            }
        }
        return parseJson(chart.getConfig());
    }

    public JsonNode resolveDraftChartConfig(String chartId, Map<String, JsonNode> overrides) {
        if (overrides != null && overrides.containsKey(chartId)) {
            JsonNode draft = overrides.get(chartId);
            if (draft != null && !draft.isNull()) {
                return draft;
            }
        }
        throw new BizException(400, "Draft chart missing config override: " + chartId);
    }

    public void auditQuery(String tenantId,
                           String userId,
                           ChartQueryRequest request,
                           ChartQueryResult result,
                           String errorMessage) {
        if (result != null) {
            queryAuditService.logQuery(
                    tenantId,
                    userId,
                    request.chartId(),
                    request.datasetId(),
                    result.executedSql(),
                    (int) result.queryTimeMs(),
                    result.rowCount() > 0 ? result.rowCount() : result.rows().size(),
                    result.cacheHit(),
                    errorMessage,
                    result.rowLimit(),
                    result.truncated());
        } else {
            queryAuditService.logQuery(
                    tenantId,
                    userId,
                    request.chartId(),
                    request.datasetId(),
                    null,
                    0,
                    0,
                    false,
                    errorMessage);
        }
    }
}
