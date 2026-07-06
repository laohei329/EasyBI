package com.easybi.server.service.query;

import com.easybi.common.exception.BizException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.Map;

/** 公开盘 GET 查询 scope 参数解析（与 {@link com.easybi.server.dto.DashboardQueryRequest} 对齐）。 */
public final class DashboardScopeRequestParser {

    private DashboardScopeRequestParser() {
    }

    public static Map<String, String> parseTabActiveKeys(ObjectMapper mapper, String json) {
        if (json == null || json.isBlank()) {
            return null;
        }
        try {
            Map<String, String> parsed = mapper.readValue(json, new TypeReference<>() {});
            return parsed == null || parsed.isEmpty() ? null : parsed;
        } catch (Exception e) {
            throw new BizException(400, "Invalid tabActiveKeys JSON");
        }
    }
}
