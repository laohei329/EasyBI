package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.exception.BizException;
import com.easybi.server.dto.ResourcePermissionRequest;
import com.easybi.server.dto.ResourcePermissionResponse;
import com.easybi.server.entity.BiResourcePermission;
import com.easybi.server.entity.BiRole;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiResourcePermissionMapper;
import com.easybi.server.mapper.BiRoleMapper;
import com.easybi.server.mapper.BiUserMapper;
import com.easybi.server.mapper.BiUserRoleMapper;
import com.easybi.server.audit.Audited;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.ResourceAccessService;
import com.easybi.server.security.ResourceGuard;
import com.easybi.server.security.UserContextService;
import com.easybi.server.service.query.QueryCacheInvalidator;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
public class ResourcePermissionService {

    private static final Set<String> SUBJECT_TYPES = Set.of("user", "role");
    private static final Set<String> PERMISSION_LEVELS = Set.of("view", "edit", "manage", "deny");

    private final BiResourcePermissionMapper permissionMapper;
    private final UserContextService userContextService;
    private final ResourceGuard resourceGuard;
    private final ResourceAccessService resourceAccessService;
    private final BiUserMapper userMapper;
    private final BiRoleMapper roleMapper;
    private final BiUserRoleMapper userRoleMapper;
    private final QueryCacheInvalidator queryCacheInvalidator;

    public ResourcePermissionService(BiResourcePermissionMapper permissionMapper,
                                     UserContextService userContextService,
                                     ResourceGuard resourceGuard,
                                     ResourceAccessService resourceAccessService,
                                     BiUserMapper userMapper,
                                     BiRoleMapper roleMapper,
                                     BiUserRoleMapper userRoleMapper,
                                     QueryCacheInvalidator queryCacheInvalidator) {
        this.permissionMapper = permissionMapper;
        this.userContextService = userContextService;
        this.resourceGuard = resourceGuard;
        this.resourceAccessService = resourceAccessService;
        this.userMapper = userMapper;
        this.roleMapper = roleMapper;
        this.userRoleMapper = userRoleMapper;
        this.queryCacheInvalidator = queryCacheInvalidator;
    }

    public List<ResourcePermissionResponse> list(String resourceType, String resourceId) {
        requireResourceExists(resourceType, resourceId);
        requireCallerCanManageResource(resourceType, resourceId);
        return permissionMapper.selectList(new LambdaQueryWrapper<BiResourcePermission>()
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
        requireCallerCanManageResource(request.resourceType(), request.resourceId());
        String subjectType = normalizeSubjectType(request.subjectType());
        String permission = normalizePermission(request.permission());
        requireSubjectExists(subjectType, request.subjectId());
        requireNoGrantEscalation(
                request.resourceType(), request.resourceId(), subjectType, request.subjectId(), permission);
        String resourceType = request.resourceType().trim().toLowerCase(Locale.ROOT);
        String resourceId = request.resourceId().trim();
        BiResourcePermission existing = permissionMapper.selectOne(new LambdaQueryWrapper<BiResourcePermission>()
                .eq(BiResourcePermission::getResourceType, resourceType)
                .eq(BiResourcePermission::getResourceId, resourceId)
                .eq(BiResourcePermission::getSubjectType, subjectType)
                .eq(BiResourcePermission::getSubjectId, request.subjectId().trim()));
        if (existing != null) {
            existing.setPermission(permission);
            permissionMapper.updateById(existing);
            evictQueryCacheForSubject(subjectType, request.subjectId().trim());
            return new ResourcePermissionResponse(
                    existing.getId(), existing.getResourceType(), existing.getResourceId(),
                    existing.getSubjectType(), existing.getSubjectId(), existing.getPermission(), existing.getCreatedAt());
        }
        BiResourcePermission entity = new BiResourcePermission();
        entity.setId(UUID.randomUUID().toString());
        entity.setResourceType(resourceType);
        entity.setResourceId(resourceId);
        entity.setSubjectType(subjectType);
        entity.setSubjectId(request.subjectId().trim());
        entity.setPermission(permission);
        entity.setCreatedAt(LocalDateTime.now());
        permissionMapper.insert(entity);
        evictQueryCacheForSubject(subjectType, request.subjectId().trim());
        return new ResourcePermissionResponse(
                entity.getId(), entity.getResourceType(), entity.getResourceId(),
                entity.getSubjectType(), entity.getSubjectId(), entity.getPermission(), entity.getCreatedAt());
    }

    @Transactional
    @Audited(action = "permission.revoke", resourceType = "#perm.resourceType", resourceId = "#perm.resourceId")
    public void revoke(String id) {
        BiResourcePermission perm = requirePermission(id);
        requireCallerCanManageResource(perm.getResourceType(), perm.getResourceId());
        permissionMapper.deleteById(perm.getId());
        evictQueryCacheForSubject(perm.getSubjectType(), perm.getSubjectId());
    }

    private void evictQueryCacheForSubject(String subjectType, String subjectId) {
        if (subjectId == null || subjectId.isBlank()) {
            return;
        }
        String type = subjectType != null ? subjectType.trim().toLowerCase(Locale.ROOT) : "";
        if ("user".equals(type)) {
            queryCacheInvalidator.evictByUser(subjectId.trim());
            return;
        }
        if ("role".equals(type)) {
            for (String userId : userRoleMapper.findUserIdsByRoleId(subjectId.trim())) {
                queryCacheInvalidator.evictByUser(userId);
            }
        }
    }

    /** 加载 ACL 记录，不存在则 404。 */
    public BiResourcePermission requirePermission(String id) {
        BiResourcePermission perm = permissionMapper.selectOne(new LambdaQueryWrapper<BiResourcePermission>()
                .eq(BiResourcePermission::getId, id)
                );
        if (perm == null) {
            throw new BizException(404, "Permission not found");
        }
        return perm;
    }

    private void requireCallerCanManageResource(String resourceType, String resourceId) {
        String type = resourceType != null ? resourceType.trim().toLowerCase(Locale.ROOT) : "";
        switch (type) {
            case "dataset" -> resourceAccessService.requireDatasetManage(resourceId);
            case "datasource" -> resourceAccessService.requireDataSourceManage(resourceId);
            default -> {
                BiDashboard dashboard = resourceGuard.requireDashboard(resourceId);
                resourceAccessService.requireDashboardManage(dashboard);
            }
        }
    }

    private void requireResourceExists(String resourceType, String resourceId) {
        if (resourceId == null || resourceId.isBlank()) {
            throw new BizException(400, "resourceId is required");
        }
        String type = resourceType != null ? resourceType.trim().toLowerCase() : "";
        switch (type) {
            case "dataset" -> resourceGuard.requireDataset(resourceId);
            case "datasource" -> resourceGuard.requireDataSource(resourceId);
            default -> resourceGuard.requireDashboard(resourceId);
        }
    }

    private void requireNoGrantEscalation(String resourceType,
                                          String resourceId,
                                          String subjectType,
                                          String subjectId,
                                          String grantedPermission) {
        if (resourceAccessService.isCallerAdmin()) {
            return;
        }
        EasyBiUserDetails caller = userContextService.requireAuthenticatedUser();
        String subject = subjectId.trim();
        if ("user".equals(subjectType) && caller.getUserId().equalsIgnoreCase(subject)) {
            throw new BizException(403, "Cannot grant resource permission to yourself");
        }
        String callerLevel = resourceAccessService.callerEffectiveAclLevel(resourceType, resourceId);
        int callerRank = aclRank(callerLevel);
        int grantRank = aclRank(grantedPermission);
        if ("role".equals(subjectType)
                && caller.getRoleIds().stream().anyMatch(id -> id.equalsIgnoreCase(subject))
                && grantRank > callerRank) {
            throw new BizException(403, "Cannot escalate permission for your own role");
        }
        if (grantRank > callerRank) {
            throw new BizException(403, "Cannot grant permission higher than your effective level on this resource");
        }
    }

    private static int aclRank(String permission) {
        if (permission == null) {
            return 0;
        }
        return switch (permission.trim().toLowerCase(Locale.ROOT)) {
            case "view" -> 1;
            case "edit" -> 2;
            case "manage", "deny" -> 3;
            default -> 0;
        };
    }

    private static String normalizeSubjectType(String subjectType) {
        if (subjectType == null || subjectType.isBlank()) {
            throw new BizException(400, "subjectType is required");
        }
        String normalized = subjectType.trim().toLowerCase(Locale.ROOT);
        if (!SUBJECT_TYPES.contains(normalized)) {
            throw new BizException(400, "subjectType must be user or role");
        }
        return normalized;
    }

    private static String normalizePermission(String permission) {
        if (permission == null || permission.isBlank()) {
            throw new BizException(400, "permission is required");
        }
        String normalized = permission.trim().toLowerCase(Locale.ROOT);
        if (!PERMISSION_LEVELS.contains(normalized)) {
            throw new BizException(400, "permission must be view, edit, manage, or deny");
        }
        return normalized;
    }

    private void requireSubjectExists(String subjectType, String subjectId) {
        if (subjectId == null || subjectId.isBlank()) {
            throw new BizException(400, "subjectId is required");
        }
        String id = subjectId.trim();
        if ("user".equals(subjectType)) {
            BiUser user = userMapper.selectById(id);
            if (user == null) {
                throw new BizException(400, "Invalid user: " + id);
            }
            return;
        }
        BiRole role = roleMapper.selectById(id);
        if (role == null) {
            throw new BizException(400, "Invalid role: " + id);
        }
    }
}
