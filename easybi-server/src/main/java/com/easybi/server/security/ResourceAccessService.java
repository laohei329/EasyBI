package com.easybi.server.security;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.entity.BiResourcePermission;
import com.easybi.server.mapper.BiResourcePermissionMapper;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Locale;

/**
 * 资源 ACL（bi_resource_permission）：dashboard / dataset / datasource 访问控制。
 */
@Service
public class ResourceAccessService {

    private final BiResourcePermissionMapper permissionMapper;
    private final PermissionChecker permissionChecker;
    private final UserContextService userContextService;
    private final TenantGuard tenantGuard;

    public ResourceAccessService(BiResourcePermissionMapper permissionMapper,
                                 PermissionChecker permissionChecker,
                                 UserContextService userContextService,
                                 TenantGuard tenantGuard) {
        this.permissionMapper = permissionMapper;
        this.permissionChecker = permissionChecker;
        this.userContextService = userContextService;
        this.tenantGuard = tenantGuard;
    }

    public void requireDashboardView(BiDashboard dashboard) {
        if (isAdmin()) {
            return;
        }
        if (hasDeny("dashboard", dashboard.getId())) {
            throw new BizException(403, "Access denied by resource ACL");
        }
        if (hasAllow("dashboard", dashboard.getId(), "view", "edit", "manage")) {
            return;
        }
        if ("public".equalsIgnoreCase(dashboard.getPermissionType())) {
            if (!dashboard.published()) {
                throw new BizException(403, "Dashboard is not published");
            }
            if (permissionChecker.hasPermission("dashboard:view")) {
                return;
            }
        }
        if (!dashboard.published()) {
            throw new BizException(403, "Dashboard is not published");
        }
        permissionChecker.requirePermission("dashboard:view");
    }

    /**
     * 已发布仪表盘经 publishToken 查询：已登录即可读数据，不强制全局 dashboard:view（architecture §10.6）。
     * 仍拒绝 dashboard 级 deny；显式 allow 优先放行。
     */
    public void requirePublishedDashboardView(BiDashboard dashboard) {
        if (isAdmin()) {
            return;
        }
        if (!dashboard.published()) {
            throw new BizException(403, "Dashboard is not published");
        }
        if (hasDeny("dashboard", dashboard.getId())) {
            throw new BizException(403, "Access denied by resource ACL");
        }
        if (hasAllow("dashboard", dashboard.getId(), "view", "edit", "manage")) {
            return;
        }
        if (currentUser() == null) {
            throw new BizException(401, "Authentication required for this published dashboard");
        }
    }

    public void requireDashboardManage(BiDashboard dashboard) {
        if (isAdmin()) {
            return;
        }
        if (hasDeny("dashboard", dashboard.getId())) {
            throw new BizException(403, "Access denied by resource ACL");
        }
        if (hasAllow("dashboard", dashboard.getId(), "edit", "manage")) {
            return;
        }
        permissionChecker.requirePermission("dashboard:manage");
    }

    /** 列表过滤：当前用户是否可查看该仪表盘（不抛异常） */
    public boolean canDashboardView(BiDashboard dashboard) {
        try {
            requireDashboardView(dashboard);
            return true;
        } catch (BizException e) {
            return false;
        }
    }

    /** 列表过滤：当前用户是否可查看该数据集（不抛异常） */
    public boolean canDatasetView(String datasetId) {
        try {
            requireDatasetView(datasetId);
            return true;
        } catch (BizException e) {
            return false;
        }
    }

    public void requireDatasetView(String datasetId) {
        if (datasetId == null || datasetId.isBlank()) {
            return;
        }
        tenantGuard.requireDataset(datasetId);
        if (isAdmin()) {
            return;
        }
        if (hasDeny("dataset", datasetId)) {
            throw new BizException(403, "Access denied by resource ACL");
        }
        if (hasAllow("dataset", datasetId, "view", "edit", "manage")) {
            return;
        }
        List<BiResourcePermission> acl = loadForResource("dataset", datasetId);
        if (!acl.isEmpty()) {
            throw new BizException(403, "Forbidden: dataset access denied by resource ACL");
        }
        if (!permissionChecker.hasPermission("dataset:view")
                && !permissionChecker.hasPermission("dataset:manage")) {
            throw new BizException(403, "Forbidden: dataset access required");
        }
    }

    /** 列表过滤：当前用户是否可查看该数据源（不抛异常） */
    public boolean canDataSourceView(String sourceId) {
        try {
            requireDataSourceView(sourceId);
            return true;
        } catch (BizException e) {
            return false;
        }
    }

    public void requireDataSourceView(String sourceId) {
        if (sourceId == null || sourceId.isBlank()) {
            return;
        }
        tenantGuard.requireDataSource(sourceId, userContextService.currentTenantId());
        if (isAdmin()) {
            return;
        }
        if (hasDeny("datasource", sourceId)) {
            throw new BizException(403, "Access denied by resource ACL");
        }
        if (hasAllow("datasource", sourceId, "view", "edit", "manage")) {
            return;
        }
        List<BiResourcePermission> acl = loadForResource("datasource", sourceId);
        if (!acl.isEmpty()) {
            throw new BizException(403, "Forbidden: data source access denied by resource ACL");
        }
        if (!permissionChecker.hasPermission("datasource:view")
                && !permissionChecker.hasPermission("datasource:manage")) {
            throw new BizException(403, "Forbidden: data source access required");
        }
    }

    public void requireDatasetManage(String datasetId) {
        if (datasetId == null || datasetId.isBlank()) {
            return;
        }
        tenantGuard.requireDataset(datasetId);
        if (isAdmin()) {
            return;
        }
        if (hasDeny("dataset", datasetId)) {
            throw new BizException(403, "Access denied by resource ACL");
        }
        if (hasAllow("dataset", datasetId, "edit", "manage")) {
            return;
        }
        permissionChecker.requirePermission("dataset:manage");
    }

    public void requireDataSourceManage(String sourceId) {
        if (sourceId == null || sourceId.isBlank()) {
            return;
        }
        tenantGuard.requireDataSource(sourceId, userContextService.currentTenantId());
        if (isAdmin()) {
            return;
        }
        if (hasDeny("datasource", sourceId)) {
            throw new BizException(403, "Access denied by resource ACL");
        }
        if (hasAllow("datasource", sourceId, "edit", "manage")) {
            return;
        }
        permissionChecker.requirePermission("datasource:manage");
    }

    private boolean hasDeny(String resourceType, String resourceId) {
        EasyBiUserDetails user = currentUser();
        if (user == null) {
            return false;
        }
        List<BiResourcePermission> perms = loadForResource(resourceType, resourceId);
        for (BiResourcePermission p : perms) {
            if ("deny".equalsIgnoreCase(p.getPermission()) && matchesSubject(p, user)) {
                return true;
            }
        }
        return false;
    }

    private boolean hasAllow(String resourceType, String resourceId, String... levels) {
        EasyBiUserDetails user = currentUser();
        if (user == null) {
            return false;
        }
        List<BiResourcePermission> perms = loadForResource(resourceType, resourceId);
        for (BiResourcePermission p : perms) {
            if ("deny".equalsIgnoreCase(p.getPermission())) {
                continue;
            }
            if (matchesSubject(p, user)) {
                for (String level : levels) {
                    if (level.equalsIgnoreCase(p.getPermission())) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    private List<BiResourcePermission> loadForResource(String resourceType, String resourceId) {
        return permissionMapper.selectList(new LambdaQueryWrapper<BiResourcePermission>()
                .eq(BiResourcePermission::getResourceType, resourceType)
                .eq(BiResourcePermission::getResourceId, resourceId)
                .eq(BiResourcePermission::getTenantId, userContextService.currentTenantId()));
    }

    private boolean matchesSubject(BiResourcePermission p, EasyBiUserDetails user) {
        if ("user".equalsIgnoreCase(p.getSubjectType())) {
            return user.getUserId().equals(p.getSubjectId());
        }
        if ("role".equalsIgnoreCase(p.getSubjectType())) {
            return user.getRoleIds().stream().anyMatch(id -> id.equalsIgnoreCase(p.getSubjectId()))
                    || user.getRoles().stream().anyMatch(r -> r.equalsIgnoreCase(p.getSubjectId()));
        }
        return false;
    }

    private boolean isAdmin() {
        EasyBiUserDetails user = currentUser();
        return user != null && user.getRoles().stream()
                .anyMatch(r -> "admin".equalsIgnoreCase(r));
    }

    private EasyBiUserDetails currentUser() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof EasyBiUserDetails d) {
            return d;
        }
        return null;
    }
}
