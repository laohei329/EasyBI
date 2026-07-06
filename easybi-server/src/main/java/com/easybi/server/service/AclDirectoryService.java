package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.constants.Permissions;
import com.easybi.common.exception.BizException;
import com.easybi.server.dto.AclSubjectOption;
import com.easybi.server.dto.AclSubjectsResponse;
import com.easybi.server.entity.BiResourcePermission;
import com.easybi.server.entity.BiRole;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiResourcePermissionMapper;
import com.easybi.server.mapper.BiRoleMapper;
import com.easybi.server.mapper.BiUserMapper;
import com.easybi.server.security.AclManageAuthorization;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.security.ResourceAccessService;
import com.easybi.server.security.UserContextService;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * 用户/角色只读目录，供 ACL 授权 UI 下拉选择。
 * <p>资源级 manage（无全局 manage）时：用户仅 ACL 已有主体；角色为 ACL 已有角色 ∪ 当前用户所属角色（可授新角色而不枚举全库）。
 */
@Service
public class AclDirectoryService {

    private final BiUserMapper userMapper;
    private final BiRoleMapper roleMapper;
    private final BiResourcePermissionMapper permissionMapper;
    private final PermissionChecker permissionChecker;
    private final ResourceAccessService resourceAccessService;
    private final AclManageAuthorization aclManageAuthorization;
    private final UserContextService userContextService;

    public AclDirectoryService(BiUserMapper userMapper,
                               BiRoleMapper roleMapper,
                               BiResourcePermissionMapper permissionMapper,
                               PermissionChecker permissionChecker,
                               ResourceAccessService resourceAccessService,
                               AclManageAuthorization aclManageAuthorization,
                               UserContextService userContextService) {
        this.userMapper = userMapper;
        this.roleMapper = roleMapper;
        this.permissionMapper = permissionMapper;
        this.permissionChecker = permissionChecker;
        this.resourceAccessService = resourceAccessService;
        this.aclManageAuthorization = aclManageAuthorization;
        this.userContextService = userContextService;
    }

    /**
     * 进门鉴权（由 {@link com.easybi.server.security.RequireAclSubjectsList} AOP 调用）。
     */
    public void requireListSubjectsAccess(String resourceType, String resourceId) {
        String id = resourceId != null ? resourceId.trim() : "";
        if (!id.isBlank()) {
            String type = normalizeResourceType(resourceType);
            aclManageAuthorization.requireResourceManage(type, id);
            return;
        }
        requireAnyGlobalManage();
    }

    /**
     * @param resourceType 可选；与 resourceId 同时传入时按该资源的 manage ACL 鉴权并收窄列表
     * @param resourceId   可选
     */
    public AclSubjectsResponse listSubjects(String resourceType, String resourceId) {
        String id = resourceId != null ? resourceId.trim() : "";
        if (!id.isBlank()) {
            String type = normalizeResourceType(resourceType);
            return listSubjectsForResource(type, id);
        }
        return listAllSubjects();
    }

    private AclSubjectsResponse listAllSubjects() {
        return new AclSubjectsResponse(listAllActiveUsers(), listAllRoles());
    }

    private AclSubjectsResponse listSubjectsForResource(String resourceType, String resourceId) {
        if (resourceAccessService.isCallerAdmin() || hasGlobalManageForType(resourceType)) {
            return new AclSubjectsResponse(listAllActiveUsers(), listAllRoles());
        }
        return new AclSubjectsResponse(
                listUsersOnResourceAcl(resourceType, resourceId),
                listScopedRoles(resourceType, resourceId));
    }

    private List<AclSubjectOption> listScopedRoles(String resourceType, String resourceId) {
        Map<String, BiRole> byId = new LinkedHashMap<>();
        for (BiResourcePermission perm : listResourcePermissions(resourceType, resourceId, "role")) {
            BiRole role = roleMapper.selectById(perm.getSubjectId());
            if (role != null) {
                byId.putIfAbsent(role.getId(), role);
            }
        }
        EasyBiUserDetails caller = userContextService.requireAuthenticatedUser();
        for (String roleId : caller.getRoleIds()) {
            if (roleId == null || roleId.isBlank()) {
                continue;
            }
            BiRole role = roleMapper.selectById(roleId);
            if (role != null) {
                byId.putIfAbsent(role.getId(), role);
            }
        }
        List<AclSubjectOption> options = new ArrayList<>();
        byId.values().stream()
                .sorted(Comparator.comparing(BiRole::getName, Comparator.nullsLast(String::compareToIgnoreCase)))
                .forEach(r -> options.add(toRoleOption(r)));
        return options;
    }

    private List<AclSubjectOption> listUsersOnResourceAcl(String resourceType, String resourceId) {
        Map<String, BiUser> byId = new LinkedHashMap<>();
        for (BiResourcePermission perm : listResourcePermissions(resourceType, resourceId, "user")) {
            BiUser user = userMapper.selectById(perm.getSubjectId());
            if (user != null && "active".equalsIgnoreCase(user.getStatus())) {
                byId.putIfAbsent(user.getId(), user);
            }
        }
        return byId.values().stream()
                .map(u -> new AclSubjectOption("user", u.getId(), formatUserLabel(u)))
                .toList();
    }

    private List<BiResourcePermission> listResourcePermissions(
            String resourceType, String resourceId, String subjectType) {
        return permissionMapper.selectList(new LambdaQueryWrapper<BiResourcePermission>()
                .eq(BiResourcePermission::getResourceType, resourceType)
                .eq(BiResourcePermission::getResourceId, resourceId)
                .eq(BiResourcePermission::getSubjectType, subjectType));
    }

    private List<AclSubjectOption> listAllActiveUsers() {
        return userMapper.selectList(new LambdaQueryWrapper<BiUser>()
                        .eq(BiUser::getStatus, "active")
                        .orderByAsc(BiUser::getUsername))
                .stream()
                .map(u -> new AclSubjectOption("user", u.getId(), formatUserLabel(u)))
                .toList();
    }

    private List<AclSubjectOption> listAllRoles() {
        return roleMapper.selectList(new LambdaQueryWrapper<BiRole>()
                        .orderByAsc(BiRole::getName))
                .stream()
                .map(this::toRoleOption)
                .toList();
    }

    private AclSubjectOption toRoleOption(BiRole role) {
        return new AclSubjectOption(
                "role",
                role.getId(),
                role.getName() + (role.getDescription() != null && !role.getDescription().isBlank()
                        ? " — " + role.getDescription()
                        : ""));
    }

    private void requireAnyGlobalManage() {
        permissionChecker.requireAnyPermission(
                Permissions.DASHBOARD_MANAGE,
                Permissions.DATASET_MANAGE,
                Permissions.DATASOURCE_MANAGE);
    }

    private boolean hasGlobalManageForType(String resourceType) {
        return switch (resourceType) {
            case "dataset" -> permissionChecker.hasPermission(Permissions.DATASET_MANAGE);
            case "datasource" -> permissionChecker.hasPermission(Permissions.DATASOURCE_MANAGE);
            default -> permissionChecker.hasPermission(Permissions.DASHBOARD_MANAGE);
        };
    }

    private static String normalizeResourceType(String resourceType) {
        String type = resourceType != null ? resourceType.trim().toLowerCase(Locale.ROOT) : "";
        if (type.isBlank()) {
            throw new BizException(400, "resourceType is required when resourceId is provided");
        }
        return type;
    }

    private static String formatUserLabel(BiUser user) {
        String display = user.getDisplayName();
        if (display != null && !display.isBlank() && !display.equals(user.getUsername())) {
            return user.getUsername() + " (" + display + ")";
        }
        return user.getUsername();
    }
}
