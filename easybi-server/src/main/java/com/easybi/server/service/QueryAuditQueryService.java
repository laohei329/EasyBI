package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.easybi.common.result.PageResult;
import com.easybi.server.dto.QueryAuditEntry;
import com.easybi.server.entity.BiQueryLog;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiQueryLogMapper;
import com.easybi.server.mapper.BiUserMapper;
import com.easybi.server.security.UserContextService;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/** 查询审计只读列表（对称 P4-203 操作审计）。 */
@Service
public class QueryAuditQueryService {

    private static final int MAX_PAGE_SIZE = 100;
    private static final int SQL_PREVIEW_LENGTH = 200;

    private final BiQueryLogMapper queryLogMapper;
    private final BiUserMapper userMapper;
    private final UserContextService userContextService;

    public QueryAuditQueryService(BiQueryLogMapper queryLogMapper,
                                  BiUserMapper userMapper,
                                  UserContextService userContextService) {
        this.queryLogMapper = queryLogMapper;
        this.userMapper = userMapper;
        this.userContextService = userContextService;
    }

    public PageResult<QueryAuditEntry> listQueries(int page,
                                                   int size,
                                                   String userId,
                                                   String chartId,
                                                   String datasetId,
                                                   Boolean failedOnly,
                                                   LocalDateTime from,
                                                   LocalDateTime to) {
        int safePage = Math.max(page, 1);
        int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        String tenantId = userContextService.currentTenantId();

        LambdaQueryWrapper<BiQueryLog> wrapper = new LambdaQueryWrapper<BiQueryLog>()
                .eq(BiQueryLog::getTenantId, tenantId)
                .orderByDesc(BiQueryLog::getCreatedAt);
        if (userId != null && !userId.isBlank()) {
            wrapper.eq(BiQueryLog::getUserId, userId.trim());
        }
        if (chartId != null && !chartId.isBlank()) {
            wrapper.eq(BiQueryLog::getChartId, chartId.trim());
        }
        if (datasetId != null && !datasetId.isBlank()) {
            wrapper.eq(BiQueryLog::getDatasetId, datasetId.trim());
        }
        if (Boolean.TRUE.equals(failedOnly)) {
            wrapper.isNotNull(BiQueryLog::getErrorMessage).ne(BiQueryLog::getErrorMessage, "");
        }
        if (from != null) {
            wrapper.ge(BiQueryLog::getCreatedAt, from);
        }
        if (to != null) {
            wrapper.le(BiQueryLog::getCreatedAt, to);
        }

        Page<BiQueryLog> result = queryLogMapper.selectPage(new Page<>(safePage, safeSize), wrapper);
        Map<String, String> usernames = resolveUsernames(result.getRecords());
        List<QueryAuditEntry> items = result.getRecords().stream()
                .map(row -> toEntry(row, usernames))
                .toList();
        return new PageResult<>(items, result.getTotal(), safePage, safeSize);
    }

    private Map<String, String> resolveUsernames(List<BiQueryLog> rows) {
        Set<String> userIds = rows.stream()
                .map(BiQueryLog::getUserId)
                .filter(Objects::nonNull)
                .filter(id -> !id.isBlank() && !"__public__".equals(id))
                .collect(Collectors.toSet());
        if (userIds.isEmpty()) {
            return Map.of();
        }
        List<BiUser> users = userMapper.selectBatchIds(userIds);
        Map<String, String> map = new HashMap<>();
        for (BiUser user : users) {
            if (user != null && user.getId() != null) {
                map.put(user.getId(), user.getUsername());
            }
        }
        return map;
    }

    private static QueryAuditEntry toEntry(BiQueryLog row, Map<String, String> usernames) {
        String userId = row.getUserId();
        String username = "__public__".equals(userId)
                ? "public"
                : (userId != null ? usernames.get(userId) : null);
        return new QueryAuditEntry(
                row.getId(),
                userId,
                username,
                row.getChartId(),
                row.getDatasetId(),
                previewSql(row.getSqlText()),
                row.getQueryTimeMs(),
                row.getRowCount(),
                row.getRowLimit(),
                row.getTruncated(),
                row.getCacheHit(),
                row.getErrorMessage(),
                row.getCreatedAt());
    }

    private static String previewSql(String sql) {
        if (sql == null || sql.isBlank()) {
            return null;
        }
        String trimmed = sql.trim();
        if (trimmed.length() <= SQL_PREVIEW_LENGTH) {
            return trimmed;
        }
        return trimmed.substring(0, SQL_PREVIEW_LENGTH) + "...";
    }
}
