package com.easybi.server.controller;

import com.easybi.common.constants.Permissions;
import com.easybi.common.result.PageResult;
import com.easybi.common.result.R;
import com.easybi.server.dto.QueryAuditEntry;
import com.easybi.server.dto.OperationAuditEntry;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.service.OperationAuditQueryService;
import com.easybi.server.service.QueryAuditQueryService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;

@RestController
@RequestMapping("/api/v1/audit")
public class AuditController {

    private final OperationAuditQueryService operationAuditQueryService;
    private final QueryAuditQueryService queryAuditQueryService;
    private final PermissionChecker permissionChecker;

    public AuditController(OperationAuditQueryService operationAuditQueryService,
                           QueryAuditQueryService queryAuditQueryService,
                           PermissionChecker permissionChecker) {
        this.operationAuditQueryService = operationAuditQueryService;
        this.queryAuditQueryService = queryAuditQueryService;
        this.permissionChecker = permissionChecker;
    }

    @GetMapping("/operations")
    public R<PageResult<OperationAuditEntry>> listOperations(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String action,
            @RequestParam(required = false) String userId,
            @RequestParam(required = false) String resourceType,
            @RequestParam(required = false) Boolean success,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to) {
        permissionChecker.requirePermission(Permissions.AUDIT_VIEW);
        return R.ok(operationAuditQueryService.listOperations(
                page, size, action, userId, resourceType, success, from, to));
    }

    @GetMapping("/queries")
    public R<PageResult<QueryAuditEntry>> listQueries(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String userId,
            @RequestParam(required = false) String chartId,
            @RequestParam(required = false) String datasetId,
            @RequestParam(required = false) Boolean failedOnly,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to) {
        permissionChecker.requirePermission(Permissions.AUDIT_VIEW);
        return R.ok(queryAuditQueryService.listQueries(
                page, size, userId, chartId, datasetId, failedOnly, from, to));
    }
}
