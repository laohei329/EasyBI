package com.easybi.server.validation.layout;

import com.easybi.common.exception.BizException;
import com.easybi.query.ChartConfigForeignFieldsValidator;
import com.easybi.query.ChartFamilies;
import com.fasterxml.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/** 保存前校验 layout 内筛选器与图表 config 扩展字段。 */
public final class DashboardSaveValidator {

    private static final Set<String> FORMAT_TARGETS = Set.of("cell", "series");
    private static final Set<String> RANGE_VARIANTS = Set.of("input", "slider");

    private DashboardSaveValidator() {
    }

    public static void validateFilterConfig(JsonNode config) {
        List<String> issues = new ArrayList<>();
        String filterType = config.path("filterType").asText("select");
        String datasetId = config.path("datasetId").asText("").trim();
        if (datasetId.isBlank()) {
            issues.add("筛选器必须指定 datasetId");
        }
        if ("range".equals(filterType)) {
            String variant = config.path("rangeVariant").asText("");
            if (variant.isBlank()) {
                issues.add("range 筛选必须指定 rangeVariant（input/slider）");
            } else if (!RANGE_VARIANTS.contains(variant)) {
                issues.add("无效的 rangeVariant: " + variant);
            }
            if (config.has("rangeMin") && config.has("rangeMax")) {
                double min = config.path("rangeMin").asDouble();
                double max = config.path("rangeMax").asDouble();
                if (min >= max) {
                    issues.add("rangeMin 必须小于 rangeMax");
                }
            }
            if (config.has("rangeStep") && config.get("rangeStep").asDouble() <= 0) {
                issues.add("rangeStep 必须大于 0");
            }
        }
        if ("numberRange".equals(filterType) || "slider".equals(filterType)) {
            issues.add("请使用 filterType=range（当前仍为废弃类型 " + filterType + "）");
        }
        if (!issues.isEmpty()) {
            throw new BizException(400, String.join("; ", issues));
        }
    }

    /** normalize 前：与前端 validateForeignChartFields 对齐，显式拒绝无关配置键。 */
    public static void validateForeignChartFields(JsonNode config, String chartType) {
        ChartConfigForeignFieldsValidator.validate(config, chartType);
    }

    /** normalize 后：formatRules 族分支与废弃字段。 */
    public static void validateChartConfig(JsonNode config) {
        String chartType = config.path("chartType").asText("bar");
        String family = ChartFamilies.of(chartType);

        JsonNode rules = config.path("formatRules");
        if (rules.isArray()) {
            for (JsonNode r : rules) {
                String target = r.path("target").asText("");
                if (!FORMAT_TARGETS.contains(target)) {
                    throw new BizException(400, "formatRules.target 必须为 cell 或 series");
                }
                if ("cell".equals(target) && !"table".equals(family)) {
                    throw new BizException(400, "cell 条件格式仅适用于表格");
                }
                if ("series".equals(target) && !"cartesian".equals(family)) {
                    throw new BizException(400, "series 条件格式仅适用于笛卡尔图");
                }
                if ("cell".equals(target) && r.path("field").asText("").isBlank()) {
                    throw new BizException(400, "formatRules（cell）必须指定 field");
                }
                if (!r.has("op") || !r.has("value")) {
                    throw new BizException(400, "formatRules 必须包含 op 与 value");
                }
            }
        }
        if (config.has("conditionFormat") || config.has("chartSeriesFormat")) {
            throw new BizException(400, "请使用 formatRules，勿再保存 conditionFormat/chartSeriesFormat");
        }
    }
}
