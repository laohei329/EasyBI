package com.easybi.server.security;

import com.easybi.server.entity.BiChart;
import com.easybi.server.entity.BiDashboard;
import org.springframework.stereotype.Component;

/**
 * 仪表盘访问校验：租户 + RBAC + 资源 ACL 单一入口。
 */
@Component
public class DashboardAccessPolicy {

    private final TenantGuard tenantGuard;
    private final PermissionChecker permissionChecker;
    private final ResourceAccessService resourceAccessService;

    public DashboardAccessPolicy(TenantGuard tenantGuard,
                                 PermissionChecker permissionChecker,
                                 ResourceAccessService resourceAccessService) {
        this.tenantGuard = tenantGuard;
        this.permissionChecker = permissionChecker;
        this.resourceAccessService = resourceAccessService;
    }

    public BiDashboard requireView(String dashboardId) {
        BiDashboard dashboard = tenantGuard.requireDashboard(dashboardId);
        if (permissionChecker.hasPermission("dashboard:manage")) {
            resourceAccessService.requireDashboardManage(dashboard);
        } else {
            resourceAccessService.requireDashboardView(dashboard);
        }
        return dashboard;
    }

    public BiDashboard requireManage(String dashboardId) {
        BiDashboard dashboard = tenantGuard.requireDashboard(dashboardId);
        resourceAccessService.requireDashboardManage(dashboard);
        return dashboard;
    }

    /** 回收站：已加载的仪表盘（含 deleted_at）校验 manage，避免 requireDashboard 排除软删记录。 */
    public void requireManage(BiDashboard dashboard) {
        tenantGuard.requireDashboardTenant(dashboard);
        resourceAccessService.requireDashboardManage(dashboard);
    }

    public BiDashboard requireChartAccess(BiChart chart) {
        BiDashboard dashboard = tenantGuard.requireChartDashboard(chart);
        if (permissionChecker.hasPermission("dashboard:manage")) {
            resourceAccessService.requireDashboardManage(dashboard);
        } else {
            resourceAccessService.requireDashboardView(dashboard);
        }
        return dashboard;
    }

    /** 列表页可见性：manage 权限看全部；否则仅已发布且 ACL 允许。 */
    public boolean canList(BiDashboard dashboard) {
        if (permissionChecker.hasPermission("dashboard:manage")) {
            return true;
        }
        return dashboard.published() && resourceAccessService.canDashboardView(dashboard);
    }
}
