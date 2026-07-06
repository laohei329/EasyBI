package com.easybi.server.security;

import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiChart;
import com.easybi.server.entity.BiDashboard;
import org.springframework.stereotype.Component;

/**
 * 仪表盘访问校验：RBAC + 资源 ACL 单一入口。
 */
@Component
public class DashboardAccessPolicy {

    private final ResourceGuard resourceGuard;
    private final ResourceAccessService resourceAccessService;

    public DashboardAccessPolicy(ResourceGuard resourceGuard,
                                 ResourceAccessService resourceAccessService) {
        this.resourceGuard = resourceGuard;
        this.resourceAccessService = resourceAccessService;
    }

    public BiDashboard requireView(String dashboardId) {
        BiDashboard dashboard = resourceGuard.requireDashboard(dashboardId);
        resourceAccessService.requireDashboardRead(dashboard);
        return dashboard;
    }

    /**
     * 公开链接读盘：经有效 publishToken 进入的请求，登录即可查看该盘（仍校验 deny ACL）。
     * 非公开链路回退 {@link #requireView(String)}。
     */
    public BiDashboard requirePublishedView(BiDashboard dashboard) {
        resourceGuard.requireDashboardExists(dashboard);
        if (!dashboard.published()) {
            throw new BizException(403, "Dashboard is not published");
        }
        if (PublishedDashboardRequestContext.isActiveFor(dashboard.getId())) {
            resourceAccessService.requireDashboardViewViaPublishLink(dashboard);
            return dashboard;
        }
        resourceAccessService.requireDashboardRead(dashboard);
        return dashboard;
    }

    /** 保存/布局/设计器草稿：资源 edit 或 manage ACL。 */
    public BiDashboard requireEdit(String dashboardId) {
        BiDashboard dashboard = resourceGuard.requireDashboard(dashboardId);
        resourceAccessService.requireDashboardEdit(dashboard);
        return dashboard;
    }

    /** 发布/删除/回滚：资源 manage ACL。 */
    public BiDashboard requireManage(String dashboardId) {
        BiDashboard dashboard = resourceGuard.requireDashboard(dashboardId);
        resourceAccessService.requireDashboardManage(dashboard);
        return dashboard;
    }

    /** 回收站：已加载的仪表盘（含 deleted_at）校验 manage，避免 requireDashboard 排除软删记录。 */
    public void requireManage(BiDashboard dashboard) {
        resourceGuard.requireDashboardExists(dashboard);
        resourceAccessService.requireDashboardManage(dashboard);
    }

    public BiChart requireChartAccess(BiChart chart) {
        BiDashboard dashboard = resourceGuard.requireChartDashboard(chart);
        resourceAccessService.requireDashboardRead(dashboard);
        return chart;
    }

    /** 列表过滤：view 或 manage ACL 均可；仅 role-admin 在 ACL 层 bypass。 */
    public boolean canList(BiDashboard dashboard) {
        if (resourceAccessService.canDashboardView(dashboard)) {
            return true;
        }
        return resourceAccessService.canDashboardManage(dashboard);
    }

    /** 当前用户是否可编辑（设计/保存）。 */
    public boolean canEdit(BiDashboard dashboard) {
        return resourceAccessService.canDashboardEdit(dashboard);
    }

    /** 当前用户是否可发布/删除/回滚/授权（资源 manage ACL）。 */
    public boolean canResourceManage(BiDashboard dashboard) {
        return resourceAccessService.canDashboardManage(dashboard);
    }

    /** @deprecated 使用 {@link #canResourceManage} */
    @Deprecated
    public boolean canPublish(BiDashboard dashboard) {
        return canResourceManage(dashboard);
    }

    /** @deprecated 语义同 {@link #canEdit}，保留兼容。 */
    public boolean canManage(BiDashboard dashboard) {
        return canEdit(dashboard);
    }
}
