package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.enums.DataSourceType;
import com.easybi.common.exception.BizException;
import com.easybi.server.config.QueryProperties;
import com.easybi.metadata.adapter.model.ConnectionConfig;
import com.easybi.metadata.adapter.model.QueryOptions;
import com.easybi.metadata.adapter.model.QueryResult;
import com.easybi.query.BaseSqlResolver;
import com.easybi.query.PermissionGuard;
import com.easybi.query.ChartConfigSanitizer;
import com.easybi.query.JoinRelation;
import com.easybi.query.SqlDialectSupport;
import com.easybi.server.service.query.AdHocQueryExecutor;
import com.easybi.server.service.query.QueryCacheInvalidator;
import com.easybi.server.dto.*;
import com.easybi.server.entity.BiDataSource;
import com.easybi.server.entity.BiDataset;
import com.easybi.server.entity.BiDatasetField;
import com.easybi.server.entity.BiDatasetRelation;
import com.easybi.server.entity.BiChart;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.mapper.BiChartMapper;
import com.easybi.server.mapper.BiDatasetFieldMapper;
import com.easybi.server.mapper.BiDatasetMapper;
import com.easybi.server.mapper.BiDatasetRelationMapper;
import com.easybi.server.audit.Audited;
import com.easybi.server.audit.AuditRequestContext;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.security.ResourceAccessService;
import com.easybi.server.security.UserContextService;
import com.easybi.server.validation.layout.DashboardFilterFieldPolicy;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class DatasetService {

    private static final Logger log = LoggerFactory.getLogger(DatasetService.class);

    private final BiDatasetMapper datasetMapper;
    private final BiDatasetFieldMapper fieldMapper;
    private final BiDatasetRelationMapper relationMapper;
    private final BiChartMapper chartMapper;
    private final com.easybi.server.mapper.BiDataSourceMapper dataSourceMapper;
    private final DataSourceConfigHelper configHelper;
    private final BaseSqlResolver baseSqlResolver;
    private final AdHocQueryExecutor adHocQueryExecutor;
    private final ObjectMapper objectMapper;
    private final ResourceAccessService resourceAccessService;
    private final CalculatedFieldService calculatedFieldService;
    private final ChartConfigValidationService chartConfigValidationService;
    private final QueryProperties queryProperties;
    private final UserContextService userContextService;
    private final QueryCacheInvalidator queryCacheInvalidator;
    private final OperationAuditService operationAuditService;
    private final PermissionGuard permissionGuard;
    private final DashboardAccessPolicy dashboardAccessPolicy;

    private static final int FIELD_VALUES_DEFAULT_LIMIT = 500;
    private static final int FIELD_VALUES_MAX_LIMIT = 2000;

    public DatasetService(BiDatasetMapper datasetMapper,
                          BiDatasetFieldMapper fieldMapper,
                          BiDatasetRelationMapper relationMapper,
                          BiChartMapper chartMapper,
                          com.easybi.server.mapper.BiDataSourceMapper dataSourceMapper,
                          DataSourceConfigHelper configHelper,
                          BaseSqlResolver baseSqlResolver,
                          AdHocQueryExecutor adHocQueryExecutor,
                          ObjectMapper objectMapper,
                          ResourceAccessService resourceAccessService,
                          CalculatedFieldService calculatedFieldService,
                          ChartConfigValidationService chartConfigValidationService,
                          QueryProperties queryProperties,
                          UserContextService userContextService,
                          QueryCacheInvalidator queryCacheInvalidator,
                          OperationAuditService operationAuditService,
                          PermissionGuard permissionGuard,
                          DashboardAccessPolicy dashboardAccessPolicy) {
        this.datasetMapper = datasetMapper;
        this.fieldMapper = fieldMapper;
        this.relationMapper = relationMapper;
        this.chartMapper = chartMapper;
        this.dataSourceMapper = dataSourceMapper;
        this.configHelper = configHelper;
        this.baseSqlResolver = baseSqlResolver;
        this.adHocQueryExecutor = adHocQueryExecutor;
        this.objectMapper = objectMapper;
        this.resourceAccessService = resourceAccessService;
        this.calculatedFieldService = calculatedFieldService;
        this.chartConfigValidationService = chartConfigValidationService;
        this.queryProperties = queryProperties;
        this.userContextService = userContextService;
        this.queryCacheInvalidator = queryCacheInvalidator;
        this.operationAuditService = operationAuditService;
        this.permissionGuard = permissionGuard;
        this.dashboardAccessPolicy = dashboardAccessPolicy;
    }

    public List<DatasetResponse> list() {
        return datasetMapper.selectList(new LambdaQueryWrapper<BiDataset>()
                        .orderByDesc(BiDataset::getCreatedAt))
                .stream()
                .filter(d -> resourceAccessService.canDatasetView(d.getId()))
                .map(this::toResponse)
                .toList();
    }

    public DatasetResponse get(String id) {
        resourceAccessService.requireDatasetView(id);
        return toResponse(require(id));
    }

    @Transactional
    @Audited(action = "dataset.create", resourceType = "dataset", resourceId = "#result.id()")
    public DatasetResponse create(DatasetRequest request) {
        validateDatasetType(request);
        requireSourceForWrite(request.sourceId());
        validateQueryConfig(request);
        BiDataset entity = new BiDataset();
        entity.setId(UUID.randomUUID().toString());
        entity.setName(request.name());
        entity.setSourceId(request.sourceId());
        entity.setDatasetType(request.datasetType());
        entity.setQueryConfig(request.queryConfig().toString());
        entity.setCacheTtl(request.cacheTtl() != null ? request.cacheTtl() : queryProperties.defaultCacheTtlSeconds());
        entity.setRowLimit(queryProperties.chartRowLimit());
        entity.setDescription(request.description());
        entity.setCreatedBy(currentUserId());
        entity.setCreatedAt(LocalDateTime.now());
        entity.setUpdatedAt(LocalDateTime.now());
        datasetMapper.insert(entity);
        calculatedFieldService.validateFormulas(entity.getId(), request.fields(), null);
        saveFields(entity.getId(), request.fields());
        saveRelations(entity.getId(), request.relations());
        auditCustomSqlDataset("dataset.customSql.create", entity.getId(), request);
        return toResponse(entity);
    }

    @Transactional
    @Audited(action = "dataset.update", resourceType = "dataset", resourceId = "#id")
    public DatasetResponse update(String id, DatasetRequest request) {
        validateDatasetType(request);
        BiDataset entity = require(id);
        resourceAccessService.requireDatasetEdit(id);
        requireSourceForWrite(request.sourceId());
        validateQueryConfig(request);
        entity.setName(request.name());
        entity.setSourceId(request.sourceId());
        entity.setDatasetType(request.datasetType());
        entity.setQueryConfig(request.queryConfig().toString());
        entity.setCacheTtl(request.cacheTtl() != null ? request.cacheTtl() : entity.getCacheTtl());
        entity.setDescription(request.description());
        String syncedSnapshot = calculatedFieldService.syncSnapshotAfterFieldChange(
                id, entity.getSchemaSnapshot(), request.fields());
        entity.setSchemaSnapshot(syncedSnapshot);
        entity.setUpdatedAt(LocalDateTime.now());
        datasetMapper.updateById(entity);
        calculatedFieldService.validateFormulas(id, request.fields(), syncedSnapshot);
        fieldMapper.delete(new LambdaQueryWrapper<BiDatasetField>().eq(BiDatasetField::getDatasetId, id));
        saveFields(id, request.fields());
        relationMapper.delete(new LambdaQueryWrapper<BiDatasetRelation>().eq(BiDatasetRelation::getDatasetId, id));
        saveRelations(id, request.relations());
        queryCacheInvalidator.evictDataset(id);
        auditCustomSqlDataset("dataset.customSql.update", id, request);
        return toResponse(require(id));
    }

    @Transactional
    @Audited(action = "dataset.delete", resourceType = "dataset", resourceId = "#id")
    public void delete(String id) {
        BiDataset entity = require(id);
        resourceAccessService.requireDatasetManage(id);
        queryCacheInvalidator.evictDataset(id);
        long chartRefs = chartMapper.selectCount(
                new LambdaQueryWrapper<BiChart>().eq(BiChart::getDatasetId, id));
        if (chartRefs > 0) {
            throw new BizException(409, "Dataset is referenced by dashboard charts");
        }
        fieldMapper.delete(new LambdaQueryWrapper<BiDatasetField>().eq(BiDatasetField::getDatasetId, id));
        relationMapper.delete(new LambdaQueryWrapper<BiDatasetRelation>().eq(BiDatasetRelation::getDatasetId, id));
        datasetMapper.deleteById(id);
    }

    /**
     * 查询字段去重值，供筛选器下拉/树形选项使用。
     *
     * @param parentField  树形：数据集内父字段，返回 parent_value + value
     * @param cascadeField 级联：按上级筛选值过滤本字段 DISTINCT（WHERE cascadeField = value）
     */
    public FieldValuesResult listFieldValues(
            String id,
            String fieldName,
            String parentField,
            String cascadeField,
            String cascadeValue,
            List<String> cascadeValues,
            Integer limit) {
        resourceAccessService.requireDatasetView(id);
        return listFieldValuesInternal(id, fieldName, parentField, cascadeField, cascadeValue, cascadeValues, limit);
    }

    /**
     * 仪表盘筛选器字段值：须 dashboard view ACL；字段须为当前 scope 内筛选器暴露项。
     */
    public FieldValuesResult listFieldValuesForDashboard(
            String dashboardId,
            String datasetId,
            String fieldName,
            String parentField,
            String cascadeField,
            String cascadeValue,
            List<String> cascadeValues,
            Integer limit,
            Map<String, String> tabActiveKeys,
            Integer viewportWidth,
            String layoutMode) {
        BiDashboard dashboard = dashboardAccessPolicy.requireView(dashboardId);
        return listFieldValuesForDashboardLayout(
                dashboard, datasetId, fieldName, parentField,
                cascadeField, cascadeValue, cascadeValues, limit,
                tabActiveKeys, viewportWidth, layoutMode);
    }

    /**
     * 公开链接筛选器：须已通过 dashboard 读 ACL；字段须为筛选器 widget 暴露项。
     */
    public FieldValuesResult listFieldValuesForPublishedDashboard(
            BiDashboard dashboard,
            String id,
            String fieldName,
            String parentField,
            String cascadeField,
            String cascadeValue,
            List<String> cascadeValues,
            Integer limit) {
        return listFieldValuesForPublishedDashboard(
                dashboard, id, fieldName, parentField,
                cascadeField, cascadeValue, cascadeValues, limit,
                null, null, null);
    }

    public FieldValuesResult listFieldValuesForPublishedDashboard(
            BiDashboard dashboard,
            String id,
            String fieldName,
            String parentField,
            String cascadeField,
            String cascadeValue,
            List<String> cascadeValues,
            Integer limit,
            Map<String, String> tabActiveKeys,
            Integer viewportWidth,
            String layoutMode) {
        return listFieldValuesForDashboardLayout(
                dashboard, id, fieldName, parentField,
                cascadeField, cascadeValue, cascadeValues, limit,
                tabActiveKeys, viewportWidth, layoutMode);
    }

    private FieldValuesResult listFieldValuesForDashboardLayout(
            BiDashboard dashboard,
            String id,
            String fieldName,
            String parentField,
            String cascadeField,
            String cascadeValue,
            List<String> cascadeValues,
            Integer limit,
            Map<String, String> tabActiveKeys,
            Integer viewportWidth,
            String layoutMode) {
        requireDatasetReferencedByDashboard(dashboard, id);
        List<BiChart> charts = chartMapper.selectList(new LambdaQueryWrapper<BiChart>()
                .eq(BiChart::getDashboardId, dashboard.getId()));
        JsonNode layout = parseJson(dashboard.getLayoutConfig());
        DashboardFilterFieldPolicy.requireFilterField(
                layout, charts, id, fieldName, parentField, tabActiveKeys, viewportWidth, layoutMode);
        if (cascadeField != null && !cascadeField.isBlank()) {
            DashboardFilterFieldPolicy.requireFilterField(
                    layout, charts, id, cascadeField, null, tabActiveKeys, viewportWidth, layoutMode);
            if ((cascadeValue == null || cascadeValue.isBlank())
                    && (cascadeValues == null || cascadeValues.isEmpty())) {
                throw new BizException(400, "cascadeValue or cascadeValues is required when cascadeField is set");
            }
        }
        resourceAccessService.requireDatasetView(id);
        BiDataset dataset = require(id);
        resourceAccessService.requireDataSourceView(dataset.getSourceId(), id);
        return listFieldValuesInternal(id, fieldName, parentField, cascadeField, cascadeValue, cascadeValues, limit);
    }

    private FieldValuesResult listFieldValuesInternal(
            String id,
            String fieldName,
            String parentField,
            String cascadeField,
            String cascadeValue,
            List<String> cascadeValues,
            Integer limit) {
        BiDataset dataset = require(id);
        Set<String> allowed = chartConfigValidationService.loadAllowedFieldNames(id);
        String field = ChartConfigSanitizer.validatePlainFieldName(fieldName, allowed);
        String quotedField = "`" + field.replace("`", "") + "`";
        int rowLimit = normalizeFieldValuesLimit(limit);

        String quotedParent = null;
        if (parentField != null && !parentField.isBlank()) {
            String parent = ChartConfigSanitizer.validatePlainFieldName(parentField, allowed);
            quotedParent = "`" + parent.replace("`", "") + "`";
        }

        BiDataSource source = requireSourceForRead(dataset.getSourceId());
        ConnectionConfig conn = connectionConfig(source);
        DataSourceType dialect = conn.effectiveSqlDialect();
        JsonNode queryConfig = parseJson(dataset.getQueryConfig());
        List<JoinRelation> relations = loadJoinRelations(id);
        String baseSql = resolveEnrichedBaseSql(id, dataset, queryConfig, relations);

        String sql;
        String cascadeWhere = buildCascadeWhere(cascadeField, cascadeValue, cascadeValues, allowed);
        String rowLevelWhere = buildRowLevelAndClause(allowed);
        if (quotedParent != null) {
            sql = "SELECT DISTINCT " + quotedParent + " AS parent_value, " + quotedField + " AS value"
                    + " FROM (" + baseSql + ") t"
                    + " WHERE " + quotedField + " IS NOT NULL"
                    + cascadeWhere
                    + rowLevelWhere
                    + " ORDER BY parent_value, value";
        } else {
            sql = "SELECT DISTINCT " + quotedField + " AS value"
                    + " FROM (" + baseSql + ") t"
                    + " WHERE " + quotedField + " IS NOT NULL"
                    + cascadeWhere
                    + rowLevelWhere
                    + " ORDER BY value";
        }
        sql = SqlDialectSupport.resolveIdentifiers(sql, dialect);
        sql = SqlDialectSupport.appendRowLimit(sql, dialect, rowLimit);

        long start = System.currentTimeMillis();
        QueryResult result = adHocQueryExecutor.execute(source.getId(), conn, sql, QueryOptions.preview());
        List<FieldValueItem> items = mapFieldValueRows(result.rows(), quotedParent != null);
        return new FieldValuesResult(items, System.currentTimeMillis() - start);
    }

    private void requireDatasetReferencedByDashboard(BiDashboard dashboard, String datasetId) {
        List<BiChart> charts = chartMapper.selectList(new LambdaQueryWrapper<BiChart>()
                .eq(BiChart::getDashboardId, dashboard.getId()));
        JsonNode layout = parseJson(dashboard.getLayoutConfig());
        if (!DashboardFilterFieldPolicy.isDatasetReferenced(layout, charts, datasetId)) {
            throw new BizException(403, "Dataset is not used by this dashboard");
        }
    }

    private int normalizeFieldValuesLimit(Integer limit) {
        if (limit == null || limit <= 0) {
            return FIELD_VALUES_DEFAULT_LIMIT;
        }
        return Math.min(limit, FIELD_VALUES_MAX_LIMIT);
    }

    private String buildCascadeWhere(
            String cascadeField,
            String cascadeValue,
            List<String> cascadeValues,
            Set<String> allowed) {
        if (cascadeField == null || cascadeField.isBlank()) {
            return "";
        }
        String quoted = "`" + ChartConfigSanitizer.validatePlainFieldName(cascadeField, allowed).replace("`", "") + "`";
        if (cascadeValues != null && !cascadeValues.isEmpty()) {
            StringBuilder in = new StringBuilder(" AND ").append(quoted).append(" IN (");
            for (int i = 0; i < cascadeValues.size(); i++) {
                if (i > 0) {
                    in.append(", ");
                }
                in.append(ChartConfigSanitizer.quoteFilterValue(cascadeValues.get(i)));
            }
            return in.append(")").toString();
        }
        if (cascadeValue != null && !cascadeValue.isBlank()) {
            return " AND " + quoted + " = " + ChartConfigSanitizer.quoteFilterValue(cascadeValue);
        }
        return "";
    }

    private List<FieldValueItem> mapFieldValueRows(List<Map<String, Object>> rows, boolean withParent) {
        LinkedHashSet<String> seen = new LinkedHashSet<>();
        List<FieldValueItem> items = new ArrayList<>();
        if (rows == null) {
            return items;
        }
        for (Map<String, Object> row : rows) {
            Object rawValue = cellIgnoreCase(row, "value");
            if (rawValue == null) {
                continue;
            }
            String value = String.valueOf(rawValue).trim();
            if (value.isEmpty()) {
                continue;
            }
            String parentValue = null;
            if (withParent) {
                Object rawParent = cellIgnoreCase(row, "parent_value");
                if (rawParent != null) {
                    String p = String.valueOf(rawParent).trim();
                    if (!p.isEmpty()) {
                        parentValue = p;
                    }
                }
            }
            String key = withParent ? (parentValue + "\0" + value) : value;
            if (!seen.add(key)) {
                continue;
            }
            items.add(new FieldValueItem(value, parentValue));
        }
        return items;
    }

    private static Object cellIgnoreCase(Map<String, Object> row, String key) {
        if (row.containsKey(key)) {
            return row.get(key);
        }
        for (Map.Entry<String, Object> e : row.entrySet()) {
            if (key.equalsIgnoreCase(e.getKey())) {
                return e.getValue();
            }
        }
        return null;
    }

    public PreviewResult preview(String id) {
        resourceAccessService.requireDatasetEdit(id);
        BiDataset dataset = require(id);
        BiDataSource source = requireSourceForWrite(dataset.getSourceId());
        ConnectionConfig conn = connectionConfig(source);
        DataSourceType dialect = conn.effectiveSqlDialect();
        JsonNode queryConfig = parseJson(dataset.getQueryConfig());
        List<JoinRelation> relations = loadJoinRelations(id);
        String sql = resolveEnrichedBaseSql(id, dataset, queryConfig, relations);
        sql = wrapWithRowLevelFilter(sql, chartConfigValidationService.loadAllowedFieldNames(id));
        sql = SqlDialectSupport.enforceMaxRowLimit(sql, dialect, queryProperties.previewRowLimit());
        sql = SqlDialectSupport.resolveIdentifiers(sql, dialect);
        QueryResult result = adHocQueryExecutor.execute(source.getId(), conn, sql, QueryOptions.preview());
        Set<String> calculatedNames = calculatedFieldService.loadCalculated(id).stream()
                .map(cf -> cf.fieldName())
                .collect(Collectors.toSet());
        ObjectNode snapshot = buildSnapshot(result, calculatedNames);
        dataset.setSchemaSnapshot(snapshot.toString());
        datasetMapper.updateById(dataset);
        queryCacheInvalidator.evictDataset(id);
        return new PreviewResult(result.columns(), result.rows(), result.elapsedMs());
    }

    private String resolveEnrichedBaseSql(String id,
                                          BiDataset dataset,
                                          JsonNode queryConfig,
                                          List<JoinRelation> relations) {
        return baseSqlResolver.resolve(
                id,
                dataset.getDatasetType(),
                queryConfig,
                relations,
                dataset.getSchemaSnapshot());
    }

    public List<JoinRelation> loadJoinRelations(String datasetId) {
        return relationMapper.selectList(new LambdaQueryWrapper<BiDatasetRelation>()
                        .eq(BiDatasetRelation::getDatasetId, datasetId)
                        .orderByAsc(BiDatasetRelation::getSortOrder))
                .stream()
                .map(r -> new JoinRelation(
                        r.getLeftTable(),
                        r.getRightTable(),
                        r.getJoinType(),
                        parseJson(r.getJoinCondition())))
                .toList();
    }

    private void validateDatasetType(DatasetRequest request) {
        String type = request.datasetType();
        if (!List.of("table", "sql_query", "join_model", "union").contains(type)) {
            throw new BizException(400, "Unsupported dataset type: " + type);
        }
        if ("join_model".equals(type) && (request.relations() == null || request.relations().isEmpty())) {
            throw new BizException(400, "join_model requires at least one relation");
        }
    }

    private void validateQueryConfig(DatasetRequest request) {
        List<JoinRelation> relations = toJoinRelations(request.relations());
        baseSqlResolver.resolve(
                "query-config-validation",
                request.datasetType(),
                request.queryConfig(),
                relations,
                null);
    }

    private void auditCustomSqlDataset(String action, String datasetId, DatasetRequest request) {
        if (!isCustomSqlType(request.datasetType())) {
            return;
        }
        try {
            ObjectNode detail = objectMapper.createObjectNode();
            detail.put("datasetType", request.datasetType());
            detail.put("sqlLength", customSqlLength(request));
            detail.put("sqlFingerprint", customSqlFingerprint(request));
            operationAuditService.logOperation(
                    action,
                    "dataset",
                    datasetId,
                    objectMapper.writeValueAsString(detail),
                    true,
                    null,
                    currentUserId(),
                    AuditRequestContext.ip(),
                    AuditRequestContext.userAgent());
        } catch (Exception e) {
            log.warn("Failed to write custom SQL dataset audit: {}", e.getMessage());
        }
    }

    private static int customSqlLength(DatasetRequest request) {
        if ("sql_query".equals(request.datasetType())) {
            return request.queryConfig().path("sql").asText("").length();
        }
        return request.queryConfig().toString().length();
    }

    private static String customSqlFingerprint(DatasetRequest request) {
        if ("sql_query".equals(request.datasetType())) {
            return Integer.toHexString(request.queryConfig().path("sql").asText("").hashCode());
        }
        return Integer.toHexString(request.queryConfig().toString().hashCode());
    }

    private static boolean isCustomSqlType(String type) {
        return "sql_query".equals(type) || "union".equals(type);
    }

    private List<JoinRelation> toJoinRelations(List<DatasetRelationDto> relations) {
        if (relations == null) {
            return List.of();
        }
        return relations.stream()
                .map(r -> new JoinRelation(
                        r.leftTable(),
                        r.rightTable(),
                        r.joinType(),
                        r.joinCondition()))
                .toList();
    }

    private void saveRelations(String datasetId, List<DatasetRelationDto> relations) {
        if (relations == null) {
            return;
        }
        int order = 0;
        for (DatasetRelationDto dto : relations) {
            BiDatasetRelation rel = new BiDatasetRelation();
            rel.setId(UUID.randomUUID().toString());
            rel.setDatasetId(datasetId);
            rel.setLeftTable(dto.leftTable());
            rel.setRightTable(dto.rightTable());
            rel.setJoinType(dto.joinType());
            rel.setJoinCondition(dto.joinCondition().toString());
            rel.setSortOrder(dto.sortOrder() != null ? dto.sortOrder() : order++);
            relationMapper.insert(rel);
        }
    }

    private ObjectNode buildSnapshot(QueryResult result, Set<String> excludeColumns) {
        ObjectNode root = objectMapper.createObjectNode();
        ArrayNode fields = root.putArray("fields");
        for (String col : result.columns()) {
            if (excludeColumns != null && excludeColumns.contains(col)) {
                continue;
            }
            ObjectNode f = fields.addObject();
            f.put("field_name", col);
            f.put("data_type", "string");
        }
        return root;
    }

    private void saveFields(String datasetId, List<DatasetFieldDto> fields) {
        if (fields == null) {
            return;
        }
        int order = 0;
        for (DatasetFieldDto dto : fields) {
            BiDatasetField f = new BiDatasetField();
            f.setId(UUID.randomUUID().toString());
            f.setDatasetId(datasetId);
            f.setFieldName(dto.fieldName());
            f.setDisplayName(dto.displayName() != null ? dto.displayName() : dto.fieldName());
            f.setDataType(dto.dataType());
            f.setFieldRole(dto.fieldRole() != null ? dto.fieldRole() : "dimension");
            boolean calc = Boolean.TRUE.equals(dto.isCalculated());
            f.setIsCalculated(calc ? 1 : 0);
            f.setFormula(calc ? dto.formula() : null);
            f.setSortOrder(dto.sortOrder() != null ? dto.sortOrder() : order++);
            f.setVisible(1);
            f.setCreatedAt(LocalDateTime.now());
            fieldMapper.insert(f);
        }
    }

    private BiDataset require(String id) {
        BiDataset entity = datasetMapper.selectById(id);
        if (entity == null) {
            throw new BizException(404, "Dataset not found");
        }
        return entity;
    }

    private BiDataSource requireSourceForWrite(String sourceId) {
        BiDataSource source = loadActiveSource(sourceId);
        resourceAccessService.requireDataSourceEdit(sourceId);
        return source;
    }

    private BiDataSource requireSourceForRead(String sourceId) {
        BiDataSource source = loadActiveSource(sourceId);
        resourceAccessService.requireDataSourceView(sourceId);
        return source;
    }

    private BiDataSource loadActiveSource(String sourceId) {
        BiDataSource source = dataSourceMapper.selectOne(
                new LambdaQueryWrapper<BiDataSource>()
                        .eq(BiDataSource::getId, sourceId)
                        .isNull(BiDataSource::getDeletedAt));
        if (source == null) {
            throw new BizException(404, "Data source not found");
        }
        return source;
    }

    private ConnectionConfig connectionConfig(BiDataSource source) {
        try {
            var pool = objectMapper.readTree(source.getPoolConfig() != null ? source.getPoolConfig() : "{}");
            return configHelper.toConnectionConfig(
                    source.getSourceType(),
                    source.getConfig(),
                    pool.path("maxPoolSize").asInt(10),
                    pool.path("queryTimeoutMs").asInt(30_000));
        } catch (Exception e) {
            throw new BizException(500, "Invalid pool config");
        }
    }

    private DatasetResponse toResponse(BiDataset entity) {
        List<BiDatasetField> fields = fieldMapper.selectList(
                new LambdaQueryWrapper<BiDatasetField>()
                        .eq(BiDatasetField::getDatasetId, entity.getId())
                        .orderByAsc(BiDatasetField::getSortOrder));
        List<DatasetFieldDto> fieldDtos = fields.stream()
                .map(f -> new DatasetFieldDto(
                        f.getFieldName(),
                        f.getDisplayName(),
                        f.getDataType(),
                        f.getFieldRole(),
                        f.getSortOrder(),
                        f.getIsCalculated() != null && f.getIsCalculated() == 1,
                        f.getFormula()))
                .toList();
        List<BiDatasetRelation> rels = relationMapper.selectList(
                new LambdaQueryWrapper<BiDatasetRelation>()
                        .eq(BiDatasetRelation::getDatasetId, entity.getId())
                        .orderByAsc(BiDatasetRelation::getSortOrder));
        List<DatasetRelationDto> relationDtos = rels.stream()
                .map(r -> new DatasetRelationDto(
                        r.getLeftTable(),
                        r.getRightTable(),
                        r.getJoinType(),
                        parseJson(r.getJoinCondition()),
                        r.getSortOrder()))
                .toList();
        return new DatasetResponse(
                entity.getId(),
                entity.getName(),
                entity.getSourceId(),
                entity.getDatasetType(),
                parseJson(entity.getQueryConfig()),
                entity.getCacheTtl(),
                entity.getSchemaSnapshot() != null ? parseJson(entity.getSchemaSnapshot()) : null,
                entity.getDescription(),
                fieldDtos,
                relationDtos,
                entity.getCreatedAt(),
                entity.getUpdatedAt(),
                resourceAccessService.canDatasetEdit(entity.getId()),
                resourceAccessService.canDatasetManage(entity.getId()));
    }

    private JsonNode parseJson(String json) {
        if (json == null || json.isBlank()) {
            throw new BizException(400, "Invalid configuration JSON");
        }
        try {
            return objectMapper.readTree(json);
        } catch (Exception e) {
            throw new BizException(400, "Invalid configuration JSON");
        }
    }

    private String buildRowLevelAndClause(Set<String> allowedFields) {
        if (userContextService.skipRowLevel()) {
            return "";
        }
        List<String> conditions = permissionGuard.resolveRowLevelConditions(
                userContextService.currentDataScope(), allowedFields, false);
        if (conditions.isEmpty()) {
            return "";
        }
        return " AND " + String.join(" AND ", conditions);
    }

    private String wrapWithRowLevelFilter(String baseSql, Set<String> allowedFields) {
        if (userContextService.skipRowLevel()) {
            return baseSql;
        }
        List<String> conditions = permissionGuard.resolveRowLevelConditions(
                userContextService.currentDataScope(), allowedFields, false);
        if (conditions.isEmpty()) {
            return baseSql;
        }
        return "SELECT * FROM (" + baseSql + ") t WHERE " + String.join(" AND ", conditions);
    }

    private String currentUserId() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof EasyBiUserDetails d) {
            return d.getUserId();
        }
        return null;
    }
}
