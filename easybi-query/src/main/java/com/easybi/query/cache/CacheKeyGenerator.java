package com.easybi.query.cache;

import com.easybi.query.ChartQueryRequest;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;

/**
 * 查询缓存 Key：easybi:query:{hash}
 */
public final class CacheKeyGenerator {

    private CacheKeyGenerator() {
    }

    public static String hashBaseSql(String baseSql) {
        if (baseSql == null || baseSql.isBlank()) {
            return "__none__";
        }
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(baseSql.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest).substring(0, 16);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to hash base SQL", e);
        }
    }

    public static String generate(ChartQueryRequest request, String tenantId, String userId, String dataScopeHash,
                                String baseSqlHash, ObjectMapper mapper) {
        try {
            String payload = tenantId + ":" + userId + ":" + dataScopeHash + ":" + baseSqlHash + ":"
                    + request.datasetId() + ":"
                    + request.chartType() + ":"
                    + mapper.writeValueAsString(request.chartConfig());
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(payload.getBytes(StandardCharsets.UTF_8));
            return "easybi:query:tenant:" + tenantId + ":ds:" + request.datasetId() + ":"
                    + HexFormat.of().formatHex(digest).substring(0, 32);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to generate cache key", e);
        }
    }

    public static String datasetPrefix(String tenantId, String datasetId) {
        return "easybi:query:tenant:" + tenantId + ":ds:" + datasetId + ":";
    }

    public static String tenantPrefix(String tenantId) {
        return "easybi:query:tenant:" + tenantId + ":";
    }
}
