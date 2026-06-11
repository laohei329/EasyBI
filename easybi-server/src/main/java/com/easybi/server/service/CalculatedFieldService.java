package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.exception.BizException;
import com.easybi.query.CalculatedField;
import com.easybi.query.CalculatedFieldSqlBuilder;
import com.easybi.query.FormulaParser;
import com.easybi.server.dto.DatasetFieldDto;
import com.easybi.server.entity.BiDatasetField;
import com.easybi.server.mapper.BiDatasetFieldMapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.stereotype.Service;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * 数据集计算字段：公式解析与 SQL 片段注入。
 * <p><b>方言限制</b>：{@link FormulaParser} / {@link CalculatedFieldSqlBuilder} 当前仅保证 MySQL 与
 * PostgreSQL 语法兼容；Oracle、SQL Server 数据源请避免计算字段，或仅连接 MySQL/PG 演示库。
 */
@Service
public class CalculatedFieldService {

    private final BiDatasetFieldMapper fieldMapper;
    private final ObjectMapper objectMapper;

    public CalculatedFieldService(BiDatasetFieldMapper fieldMapper, ObjectMapper objectMapper) {
        this.fieldMapper = fieldMapper;
        this.objectMapper = objectMapper;
    }

    public List<CalculatedField> loadCalculated(String datasetId) {
        return fieldMapper.selectList(new LambdaQueryWrapper<BiDatasetField>()
                        .eq(BiDatasetField::getDatasetId, datasetId)
                        .eq(BiDatasetField::getIsCalculated, 1)
                        .orderByAsc(BiDatasetField::getSortOrder))
                .stream()
                .filter(f -> f.getFormula() != null && !f.getFormula().isBlank())
                .map(f -> new CalculatedField(f.getFieldName(), f.getFormula()))
                .toList();
    }

    public Set<String> loadPhysicalFieldNames(String datasetId, String schemaSnapshot) {
        Set<String> calculatedNames = new HashSet<>();
        for (CalculatedField cf : loadCalculated(datasetId)) {
            calculatedNames.add(cf.fieldName());
        }
        Set<String> names = new HashSet<>();
        List<BiDatasetField> fields = fieldMapper.selectList(new LambdaQueryWrapper<BiDatasetField>()
                .eq(BiDatasetField::getDatasetId, datasetId));
        for (BiDatasetField f : fields) {
            if (f.getIsCalculated() == null || f.getIsCalculated() == 0) {
                names.add(f.getFieldName());
            }
        }
        for (String col : parseSnapshotFieldNames(schemaSnapshot)) {
            if (!calculatedNames.contains(col)) {
                names.add(col);
            }
        }
        names.removeAll(calculatedNames);
        return names;
    }

    public void validateFormulas(String datasetId, List<DatasetFieldDto> fields, String schemaSnapshot) {
        if (fields == null) {
            return;
        }
        Set<String> calculatedNames = collectCalculatedNames(datasetId, fields);
        Set<String> physical = buildPhysicalNamesForValidation(fields, schemaSnapshot, calculatedNames);

        for (DatasetFieldDto f : fields) {
            if (Boolean.TRUE.equals(f.isCalculated())) {
                if (f.formula() == null || f.formula().isBlank()) {
                    throw new BizException(400, "Calculated field requires formula: " + f.fieldName());
                }
                if (physical.contains(f.fieldName())) {
                    throw new BizException(400, "Calculated field name conflicts with physical field: " + f.fieldName());
                }
                FormulaParser.toSql(f.formula(), physical);
            }
        }
    }

    private Set<String> collectCalculatedNames(String datasetId, List<DatasetFieldDto> fields) {
        Set<String> names = new HashSet<>();
        for (DatasetFieldDto f : fields) {
            if (Boolean.TRUE.equals(f.isCalculated())) {
                names.add(f.fieldName());
            }
        }
        for (CalculatedField cf : loadCalculated(datasetId)) {
            names.add(cf.fieldName());
        }
        return names;
    }

    /**
     * 物理列集合：请求中的非计算字段 + schema_snapshot 中的列，但排除计算字段。
     * 预览会把计算列写入 snapshot，若不剔除会导致保存时误报「与物理字段冲突」。
     */
    private Set<String> buildPhysicalNamesForValidation(List<DatasetFieldDto> fields,
                                                        String schemaSnapshot,
                                                        Set<String> calculatedNames) {
        Set<String> physical = new HashSet<>();
        for (DatasetFieldDto f : fields) {
            if (!Boolean.TRUE.equals(f.isCalculated())) {
                physical.add(f.fieldName());
            }
        }
        for (String col : parseSnapshotFieldNames(schemaSnapshot)) {
            if (!calculatedNames.contains(col)) {
                physical.add(col);
            }
        }
        physical.removeAll(calculatedNames);
        return physical;
    }

    public String enrichBaseSql(String datasetId, String baseSql, String schemaSnapshot) {
        List<CalculatedField> calculated = loadCalculated(datasetId);
        if (calculated.isEmpty()) {
            return baseSql;
        }
        Set<String> physical = loadPhysicalFieldNames(datasetId, schemaSnapshot);
        return CalculatedFieldSqlBuilder.enrich(baseSql, calculated, physical);
    }

    /**
     * 保存字段元数据前同步 schema_snapshot：剔除已删除及仍保留的计算字段列。
     * snapshot 仅表示物理表结构，计算字段以 bi_dataset_field 为准。
     */
    public String syncSnapshotAfterFieldChange(String datasetId,
                                               String schemaSnapshot,
                                               List<DatasetFieldDto> newFields) {
        Set<String> calculatedNames = new HashSet<>();
        for (CalculatedField cf : loadCalculated(datasetId)) {
            calculatedNames.add(cf.fieldName());
        }
        if (newFields != null) {
            for (DatasetFieldDto f : newFields) {
                if (Boolean.TRUE.equals(f.isCalculated())) {
                    calculatedNames.add(f.fieldName());
                }
            }
        }
        return pruneSnapshotFields(schemaSnapshot, calculatedNames);
    }

    public String pruneSnapshotFields(String schemaSnapshot, Set<String> namesToRemove) {
        if (schemaSnapshot == null || schemaSnapshot.isBlank()
                || namesToRemove == null || namesToRemove.isEmpty()) {
            return schemaSnapshot;
        }
        try {
            JsonNode root = objectMapper.readTree(schemaSnapshot);
            if (!(root instanceof ObjectNode objectNode)) {
                return schemaSnapshot;
            }
            pruneSnapshotFieldArray(objectNode, "fields", namesToRemove);
            pruneSnapshotColumnArray(objectNode, "columns", namesToRemove);
            return objectMapper.writeValueAsString(objectNode);
        } catch (Exception ignored) {
            return schemaSnapshot;
        }
    }

    private void pruneSnapshotFieldArray(ObjectNode root, String key, Set<String> namesToRemove) {
        JsonNode fieldsNode = root.get(key);
        if (!(fieldsNode instanceof ArrayNode arr)) {
            return;
        }
        for (int i = arr.size() - 1; i >= 0; i--) {
            JsonNode f = arr.get(i);
            if (f.has("field_name") && namesToRemove.contains(f.get("field_name").asText())) {
                arr.remove(i);
            }
        }
    }

    private void pruneSnapshotColumnArray(ObjectNode root, String key, Set<String> namesToRemove) {
        JsonNode columnsNode = root.get(key);
        if (!(columnsNode instanceof ArrayNode arr)) {
            return;
        }
        for (int i = arr.size() - 1; i >= 0; i--) {
            JsonNode c = arr.get(i);
            String name = null;
            if (c.has("name")) {
                name = c.get("name").asText();
            } else if (c.isTextual()) {
                name = c.asText();
            }
            if (name != null && namesToRemove.contains(name)) {
                arr.remove(i);
            }
        }
    }

    private Set<String> parseSnapshotFieldNames(String schemaSnapshot) {
        Set<String> cols = new HashSet<>();
        if (schemaSnapshot == null || schemaSnapshot.isBlank()) {
            return cols;
        }
        try {
            JsonNode root = objectMapper.readTree(schemaSnapshot);
            JsonNode fields = root.path("fields");
            if (fields.isArray()) {
                for (JsonNode f : fields) {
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
        } catch (Exception ignored) {
            // ignore
        }
        return cols;
    }
}
