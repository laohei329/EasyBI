package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.exception.BizException;
import com.easybi.query.ChartConfigSanitizer;
import com.easybi.server.entity.BiDataset;
import com.easybi.server.entity.BiDatasetField;
import com.easybi.server.mapper.BiDatasetFieldMapper;
import com.easybi.server.mapper.BiDatasetMapper;
import com.easybi.server.security.ResourceGuard;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * 校验图表配置字段是否属于数据集白名单（查询与保存共用）。
 */
@Service
public class ChartConfigValidationService {

    private final BiDatasetFieldMapper fieldMapper;
    private final BiDatasetMapper datasetMapper;
    private final ObjectMapper objectMapper;
    private final ResourceGuard resourceGuard;

    public ChartConfigValidationService(BiDatasetFieldMapper fieldMapper,
                                        BiDatasetMapper datasetMapper,
                                        ObjectMapper objectMapper,
                                        ResourceGuard resourceGuard) {
        this.fieldMapper = fieldMapper;
        this.datasetMapper = datasetMapper;
        this.objectMapper = objectMapper;
        this.resourceGuard = resourceGuard;
    }

    public Set<String> loadAllowedFieldNames(String datasetId) {
        resourceGuard.requireDataset(datasetId);
        List<BiDatasetField> fields = fieldMapper.selectList(
                new LambdaQueryWrapper<BiDatasetField>()
                        .eq(BiDatasetField::getDatasetId, datasetId)
                        .orderByAsc(BiDatasetField::getSortOrder));
        Set<String> names = new HashSet<>();
        for (BiDatasetField f : fields) {
            if (f.getFieldName() != null && !f.getFieldName().isBlank()) {
                names.add(f.getFieldName());
            }
        }
        if (!names.isEmpty()) {
            return names;
        }
        BiDataset dataset = datasetMapper.selectById(datasetId);
        if (dataset == null) {
            throw new BizException(404, "Dataset not found");
        }
        names.addAll(parseSnapshotColumns(dataset.getSchemaSnapshot()));
        if (names.isEmpty()) {
            throw new BizException(400, "Dataset has no field metadata; run preview on dataset first");
        }
        return names;
    }

    public Set<String> validateAndGetAllowed(String datasetId, String chartType, JsonNode chartConfig) {
        Set<String> allowed = loadAllowedFieldNames(datasetId);
        ChartConfigSanitizer.validate(chartConfig, chartType, allowed);
        return allowed;
    }

    private Set<String> parseSnapshotColumns(String schemaSnapshot) {
        Set<String> cols = new HashSet<>();
        if (schemaSnapshot == null || schemaSnapshot.isBlank()) {
            return cols;
        }
        try {
            JsonNode root = objectMapper.readTree(schemaSnapshot);
            JsonNode fieldNodes = root.path("fields");
            if (fieldNodes.isArray()) {
                for (JsonNode f : fieldNodes) {
                    if (f.has("field_name")) {
                        cols.add(f.get("field_name").asText());
                    }
                }
            }
            JsonNode columns = root.path("columns");
            if (columns.isArray()) {
                for (JsonNode c : columns) {
                    if (c.has("name")) {
                        cols.add(c.get("name").asText());
                    } else if (c.isTextual()) {
                        cols.add(c.asText());
                    }
                }
            }
        } catch (Exception e) {
            throw new BizException(500, "Invalid dataset schema snapshot JSON");
        }
        return cols;
    }
}
