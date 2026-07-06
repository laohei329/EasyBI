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
        return hashPayload(baseSql);
    }

    /** 任意字符串载荷 → 32 hex（128 bit）缓存指纹。 */
    public static String hashPayload(String payload) {
        if (payload == null || payload.isBlank()) {
            return "__none__";
        }
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(payload.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest).substring(0, 32);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to hash payload", e);
        }
    }

    public static String generate(ChartQueryRequest request, String userId, String dataScopeHash,
                                String baseSqlHash, ObjectMapper mapper) {
        return generate(request, userId, dataScopeHash, baseSqlHash, false, mapper);
    }

    public static String generate(ChartQueryRequest request, String userId, String dataScopeHash,
                                String baseSqlHash, boolean skipRowLevel, ObjectMapper mapper) {
        return generate(request, userId, dataScopeHash, baseSqlHash, skipRowLevel, 0, mapper);
    }

    public static String generate(ChartQueryRequest request, String userId, String dataScopeHash,
                                String baseSqlHash, boolean skipRowLevel, int rowLimit,
                                ObjectMapper mapper) {
        try {
            String payload = userId + ":" + (skipRowLevel ? "1" : "0") + ":" + dataScopeHash + ":"
                    + baseSqlHash + ":"
                    + rowLimit + ":"
                    + request.datasetId() + ":"
                    + request.chartType() + ":"
                    + mapper.writeValueAsString(request.chartConfig());
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(payload.getBytes(StandardCharsets.UTF_8));
            return "easybi:query:u:" + userId + ":ds:" + request.datasetId() + ":"
                    + HexFormat.of().formatHex(digest).substring(0, 32);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to generate cache key", e);
        }
    }

    /** 按用户失效查询缓存（前缀匹配 u:{userId}:）。 */
    public static String userPrefix(String userId) {
        if (userId == null || userId.isBlank()) {
            return queryPrefix();
        }
        return "easybi:query:u:" + userId.trim() + ":";
    }

    public static String datasetPrefix(String datasetId) {
        return "easybi:query:ds:" + datasetId + ":";
    }

    /** 索引丢失时 SCAN 匹配 u:{userId}:ds:{datasetId} 格式的 value key。 */
    public static String datasetScanPattern(String datasetId) {
        if (datasetId == null || datasetId.isBlank()) {
            return queryPrefix() + "*";
        }
        return "easybi:query:u:*:ds:" + datasetId.trim() + ":*";
    }

    /** 全局查询缓存前缀（SCAN 匹配 easybi:query:u:* 与 legacy key）。 */
    public static String queryPrefix() {
        return "easybi:query:";
    }
}
