package com.easybi.query;

import java.util.List;
import java.util.Set;

/**
 * 在基础数据集 SQL 外包装计算字段列。
 */
public final class CalculatedFieldSqlBuilder {

    private CalculatedFieldSqlBuilder() {
    }

    public static String enrich(String baseSql, List<CalculatedField> calculatedFields, Set<String> physicalFields) {
        if (calculatedFields == null || calculatedFields.isEmpty()) {
            return baseSql;
        }
        String inner = baseSql.strip();
        StringBuilder select = new StringBuilder("SELECT _src.*");
        for (CalculatedField cf : calculatedFields) {
            String expr = FormulaParser.toSql(cf.formula(), physicalFields);
            String alias = cf.fieldName().replace("`", "``");
            select.append(", (").append(expr).append(") AS `").append(alias).append("`");
        }
        return select.append(" FROM (").append(inner).append(") _src").toString();
    }
}
