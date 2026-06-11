package com.easybi.server.service;

import com.easybi.common.EasyBIConstants;
import com.easybi.server.entity.BiQueryLog;
import com.easybi.server.mapper.BiQueryLogMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.UUID;

/** 异步写入 {@code bi_query_log}（P4-201）。 */
@Service
public class QueryAuditService {

    private static final Logger log = LoggerFactory.getLogger(QueryAuditService.class);
    private static final int MAX_SQL_LENGTH = 8000;
    private static final int MAX_ERROR_LENGTH = 2000;

    private final BiQueryLogMapper queryLogMapper;

    public QueryAuditService(BiQueryLogMapper queryLogMapper) {
        this.queryLogMapper = queryLogMapper;
    }

    @Async("queryAuditExecutor")
    public void logQuery(String tenantId,
                         String userId,
                         String chartId,
                         String datasetId,
                         String sqlText,
                         int queryTimeMs,
                         int rowCount,
                         boolean cacheHit,
                         String errorMessage) {
        logQuery(tenantId, userId, chartId, datasetId, sqlText, queryTimeMs, rowCount, cacheHit, errorMessage, 0, false);
    }

    @Async("queryAuditExecutor")
    public void logQuery(String tenantId,
                         String userId,
                         String chartId,
                         String datasetId,
                         String sqlText,
                         int queryTimeMs,
                         int rowCount,
                         boolean cacheHit,
                         String errorMessage,
                         int rowLimit,
                         boolean truncated) {
        try {
            BiQueryLog entry = new BiQueryLog();
            entry.setId(UUID.randomUUID().toString());
            entry.setTenantId(tenantId != null && !tenantId.isBlank()
                    ? tenantId
                    : EasyBIConstants.DEFAULT_TENANT_ID);
            entry.setUserId(userId);
            entry.setChartId(chartId);
            entry.setDatasetId(datasetId);
            entry.setSqlText(truncate(sqlText, MAX_SQL_LENGTH));
            entry.setQueryTimeMs(Math.max(0, queryTimeMs));
            entry.setRowCount(Math.max(0, rowCount));
            entry.setRowLimit(Math.max(0, rowLimit));
            entry.setTruncated(truncated);
            entry.setCacheHit(cacheHit);
            entry.setErrorMessage(truncate(errorMessage, MAX_ERROR_LENGTH));
            entry.setCreatedAt(LocalDateTime.now());
            queryLogMapper.insert(entry);
        } catch (Exception e) {
            log.warn("Failed to write query audit log: {}", e.getMessage());
        }
    }

    private static String truncate(String value, int maxLen) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String trimmed = value.trim();
        if (trimmed.length() <= maxLen) {
            return trimmed;
        }
        return trimmed.substring(0, maxLen) + "...[truncated]";
    }
}
