package com.easybi.server.service;

import com.easybi.common.EasyBIConstants;
import com.easybi.server.entity.BiAuditLog;
import com.easybi.server.mapper.BiAuditLogMapper;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.UserContextService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.UUID;

/** 异步写入 {@code bi_audit_log}（P4-202）。 */
@Service
public class OperationAuditService {

    private static final Logger log = LoggerFactory.getLogger(OperationAuditService.class);
    private static final int MAX_DETAIL_LENGTH = 4000;
    private static final int MAX_ERROR_LENGTH = 2000;

    private final BiAuditLogMapper auditLogMapper;
    private final UserContextService userContextService;

    public OperationAuditService(BiAuditLogMapper auditLogMapper, UserContextService userContextService) {
        this.auditLogMapper = auditLogMapper;
        this.userContextService = userContextService;
    }

    @Async("queryAuditExecutor")
    public void logOperation(String action,
                             String resourceType,
                             String resourceId,
                             String detailJson,
                             boolean success,
                             String errorMessage,
                             String tenantIdOverride,
                             String userIdOverride,
                             String ip,
                             String userAgent) {
        try {
            BiAuditLog entry = new BiAuditLog();
            entry.setId(UUID.randomUUID().toString());
            entry.setTenantId(resolveTenant(tenantIdOverride));
            entry.setUserId(resolveUserId(userIdOverride));
            entry.setAction(action);
            entry.setResourceType(blankToNull(resourceType));
            entry.setResourceId(blankToNull(resourceId));
            entry.setDetail(truncate(detailJson, MAX_DETAIL_LENGTH));
            entry.setIp(blankToNull(ip));
            entry.setUserAgent(blankToNull(userAgent));
            entry.setSuccess(success);
            entry.setErrorMessage(truncate(errorMessage, MAX_ERROR_LENGTH));
            entry.setCreatedAt(LocalDateTime.now());
            auditLogMapper.insert(entry);
        } catch (Exception e) {
            log.warn("Failed to write operation audit log: {}", e.getMessage());
        }
    }

    private String resolveTenant(String override) {
        if (override != null && !override.isBlank()) {
            return override.trim();
        }
        try {
            return userContextService.currentTenantId();
        } catch (Exception e) {
            return EasyBIConstants.DEFAULT_TENANT_ID;
        }
    }

    private String resolveUserId(String override) {
        if (override != null && !override.isBlank()) {
            return override.trim();
        }
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof EasyBiUserDetails details) {
            return details.getUserId();
        }
        return null;
    }

    private static String blankToNull(String value) {
        return value != null && !value.isBlank() ? value.trim() : null;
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
