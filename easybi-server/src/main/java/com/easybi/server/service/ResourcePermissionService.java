package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.exception.BizException;
import com.easybi.server.dto.ResourcePermissionRequest;
import com.easybi.server.dto.ResourcePermissionResponse;
import com.easybi.server.entity.BiResourcePermission;
import com.easybi.server.mapper.BiResourcePermissionMapper;
import com.easybi.server.audit.Audited;
import com.easybi.server.security.TenantGuard;
import com.easybi.server.security.UserContextService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class ResourcePermissionService {

    private final BiResourcePermissionMapper permissionMapper;
    private final UserContextService userContextService;
    private final TenantGuard tenantGuard;

    public ResourcePermissionService(BiResourcePermissionMapper permissionMapper,
                                     UserContextService userContextService,
                                     TenantGuard tenantGuard) {
        this.permissionMapper = permissionMapper;
        this.userContextService = userContextService;
        this.tenantGuard = tenantGuard;
    }

    public List<ResourcePermissionResponse> list(String resourceType, String resourceId) {
        requireResourceExists(resourceType, resourceId);
        return permissionMapper.selectList(new LambdaQueryWrapper<BiResourcePermission>()
                        .eq(BiResourcePermission::getTenantId, userContextService.currentTenantId())
                        .eq(BiResourcePermission::getResourceType, resourceType)
                        .eq(BiResourcePermission::getResourceId, resourceId)
                        .orderByDesc(BiResourcePermission::getCreatedAt))
                .stream()
                .map(p -> new ResourcePermissionResponse(
                        p.getId(), p.getResourceType(), p.getResourceId(),
                        p.getSubjectType(), p.getSubjectId(), p.getPermission(), p.getCreatedAt()))
                .toList();
    }

    @Transactional
    @Audited(action = "permission.grant", resourceType = "#request.resourceType()", resourceId = "#request.resourceId()")
    public ResourcePermissionResponse grant(ResourcePermissionRequest request) {
        requireResourceExists(request.resourceType(), request.resourceId());
        BiResourcePermission entity = new BiResourcePermission();
        entity.setId(UUID.randomUUID().toString());
        entity.setTenantId(userContextService.currentTenantId());
        entity.setResourceType(request.resourceType());
        entity.setResourceId(request.resourceId());
        entity.setSubjectType(request.subjectType());
        entity.setSubjectId(request.subjectId());
        entity.setPermission(request.permission().toLowerCase());
        entity.setCreatedAt(LocalDateTime.now());
        permissionMapper.insert(entity);
        return new ResourcePermissionResponse(
                entity.getId(), entity.getResourceType(), entity.getResourceId(),
                entity.getSubjectType(), entity.getSubjectId(), entity.getPermission(), entity.getCreatedAt());
    }

    public void revoke(String id) {
        revoke(requireInCurrentTenant(id));
    }

    @Transactional
    @Audited(action = "permission.revoke", resourceType = "#perm.resourceType", resourceId = "#perm.resourceId")
    public void revoke(BiResourcePermission perm) {
        permissionMapper.deleteById(perm.getId());
    }

    /** 加载当前租户下的 ACL 记录，不存在则 404。 */
    public BiResourcePermission requireInCurrentTenant(String id) {
        BiResourcePermission perm = permissionMapper.selectOne(new LambdaQueryWrapper<BiResourcePermission>()
                .eq(BiResourcePermission::getId, id)
                .eq(BiResourcePermission::getTenantId, userContextService.currentTenantId()));
        if (perm == null) {
            throw new BizException(404, "Permission not found");
        }
        return perm;
    }

    private void requireResourceExists(String resourceType, String resourceId) {
        if (resourceId == null || resourceId.isBlank()) {
            throw new BizException(400, "resourceId is required");
        }
        String type = resourceType != null ? resourceType.trim().toLowerCase() : "";
        switch (type) {
            case "dataset" -> tenantGuard.requireDataset(resourceId);
            case "datasource" -> tenantGuard.requireDataSource(
                    resourceId, userContextService.currentTenantId());
            default -> tenantGuard.requireDashboard(resourceId);
        }
    }
}
