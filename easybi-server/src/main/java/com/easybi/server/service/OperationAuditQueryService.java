package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.easybi.common.result.PageResult;
import com.easybi.server.dto.OperationAuditEntry;
import com.easybi.server.entity.BiAuditLog;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiAuditLogMapper;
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

/** 操作审计查询（P4-203，租户内只读）。 */
@Service
public class OperationAuditQueryService {

    private static final int MAX_PAGE_SIZE = 100;

    private final BiAuditLogMapper auditLogMapper;
    private final BiUserMapper userMapper;
    private final UserContextService userContextService;

    public OperationAuditQueryService(BiAuditLogMapper auditLogMapper,
                                        BiUserMapper userMapper,
                                        UserContextService userContextService) {
        this.auditLogMapper = auditLogMapper;
        this.userMapper = userMapper;
        this.userContextService = userContextService;
    }

    public PageResult<OperationAuditEntry> listOperations(int page,
                                                          int size,
                                                          String action,
                                                          String userId,
                                                          String resourceType,
                                                          Boolean success,
                                                          LocalDateTime from,
                                                          LocalDateTime to) {
        int safePage = Math.max(page, 1);
        int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        String tenantId = userContextService.currentTenantId();

        LambdaQueryWrapper<BiAuditLog> wrapper = new LambdaQueryWrapper<BiAuditLog>()
                .eq(BiAuditLog::getTenantId, tenantId)
                .orderByDesc(BiAuditLog::getCreatedAt);
        if (action != null && !action.isBlank()) {
            wrapper.eq(BiAuditLog::getAction, action.trim());
        }
        if (userId != null && !userId.isBlank()) {
            wrapper.eq(BiAuditLog::getUserId, userId.trim());
        }
        if (resourceType != null && !resourceType.isBlank()) {
            wrapper.eq(BiAuditLog::getResourceType, resourceType.trim());
        }
        if (success != null) {
            wrapper.eq(BiAuditLog::getSuccess, success);
        }
        if (from != null) {
            wrapper.ge(BiAuditLog::getCreatedAt, from);
        }
        if (to != null) {
            wrapper.le(BiAuditLog::getCreatedAt, to);
        }

        Page<BiAuditLog> result = auditLogMapper.selectPage(new Page<>(safePage, safeSize), wrapper);
        Map<String, String> usernames = resolveUsernames(result.getRecords());
        List<OperationAuditEntry> items = result.getRecords().stream()
                .map(row -> toEntry(row, usernames))
                .toList();
        return new PageResult<>(items, result.getTotal(), safePage, safeSize);
    }

    private Map<String, String> resolveUsernames(List<BiAuditLog> rows) {
        Set<String> userIds = rows.stream()
                .map(BiAuditLog::getUserId)
                .filter(Objects::nonNull)
                .filter(id -> !id.isBlank())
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

    private static OperationAuditEntry toEntry(BiAuditLog row, Map<String, String> usernames) {
        String username = row.getUserId() != null ? usernames.get(row.getUserId()) : null;
        return new OperationAuditEntry(
                row.getId(),
                row.getUserId(),
                username,
                row.getAction(),
                row.getResourceType(),
                row.getResourceId(),
                row.getDetail(),
                row.getIp(),
                row.getSuccess(),
                row.getErrorMessage(),
                row.getCreatedAt());
    }
}
