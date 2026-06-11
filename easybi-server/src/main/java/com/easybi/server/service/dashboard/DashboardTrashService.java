package com.easybi.server.service.dashboard;

import com.easybi.common.exception.BizException;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import com.easybi.server.audit.Audited;
import com.easybi.server.dto.DashboardTrashSummary;
import com.easybi.server.dto.VersionResponse;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.security.ResourceAccessService;
import com.easybi.server.security.UserContextService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class DashboardTrashService {

    private static final Logger log = LoggerFactory.getLogger(DashboardTrashService.class);

    private final DashboardSupport support;
    private final DashboardAccessPolicy dashboardAccessPolicy;
    private final PermissionChecker permissionChecker;
    private final UserContextService userContextService;

    public DashboardTrashService(DashboardSupport support,
                                 DashboardAccessPolicy dashboardAccessPolicy,
                                 PermissionChecker permissionChecker,
                                 UserContextService userContextService) {
        this.support = support;
        this.dashboardAccessPolicy = dashboardAccessPolicy;
        this.permissionChecker = permissionChecker;
        this.userContextService = userContextService;
    }

    public List<DashboardTrashSummary> listTrash() {
        permissionChecker.requirePermission("dashboard:manage");
        String tenantId = userContextService.currentTenantId();
        return support.dashboardMapper().selectList(new LambdaQueryWrapper<BiDashboard>()
                        .eq(BiDashboard::getTenantId, tenantId)
                        .isNotNull(BiDashboard::getDeletedAt)
                        .orderByDesc(BiDashboard::getDeletedAt))
                .stream()
                .map(d -> new DashboardTrashSummary(
                        d.getId(), d.getName(), d.getDescription(), d.getVersion(), d.getDeletedAt()))
                .toList();
    }

    @Transactional
    @Audited(action = "dashboard.restore", resourceType = "dashboard", resourceId = "#id")
    public VersionResponse restore(String id) {
        BiDashboard dashboard = support.requireDeleted(id);
        dashboardAccessPolicy.requireManage(dashboard);
        LocalDateTime now = LocalDateTime.now();
        int updated = support.dashboardMapper().update(null, new UpdateWrapper<BiDashboard>()
                .eq("id", id)
                .eq("tenant_id", dashboard.getTenantId())
                .isNotNull("deleted_at")
                .set("deleted_at", null)
                .set("updated_at", now));
        if (updated == 0) {
            throw new BizException(404, "Deleted dashboard not found in trash");
        }
        return new VersionResponse(id, dashboard.getVersion());
    }

    @Transactional
    @Audited(action = "dashboard.purge", resourceType = "dashboard", resourceId = "#id")
    public void purge(String id) {
        BiDashboard dashboard = support.requireDeleted(id);
        dashboardAccessPolicy.requireManage(dashboard);
        support.purgePermanently(dashboard);
    }

    @Transactional
    public int purgeExpiredTrash(int retentionDays) {
        if (retentionDays < 1) {
            return 0;
        }
        LocalDateTime cutoff = LocalDateTime.now().minusDays(retentionDays);
        List<BiDashboard> expired = support.dashboardMapper().selectList(new LambdaQueryWrapper<BiDashboard>()
                .isNotNull(BiDashboard::getDeletedAt)
                .lt(BiDashboard::getDeletedAt, cutoff));
        for (BiDashboard dashboard : expired) {
            support.purgePermanently(dashboard);
        }
        if (!expired.isEmpty()) {
            log.info("Purged {} expired dashboards from trash (retention {} days)", expired.size(), retentionDays);
        }
        return expired.size();
    }
}
