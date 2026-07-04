package com.easybi.server.security;

import com.easybi.server.entity.BiDashboard;
import org.springframework.stereotype.Component;

/**
 * 资源 ACL 管理 API 门槛：按具体资源的 manage ACL（与 {@link com.easybi.server.service.ResourcePermissionService} 一致）。
 */
@Component
public class AclManageAuthorization {

    private final ResourceGuard resourceGuard;
    private final ResourceAccessService resourceAccessService;

    public AclManageAuthorization(ResourceGuard resourceGuard,
                                  ResourceAccessService resourceAccessService) {
        this.resourceGuard = resourceGuard;
        this.resourceAccessService = resourceAccessService;
    }

    public void requireResourceManage(String resourceType, String resourceId) {
        String type = resourceType != null ? resourceType.trim().toLowerCase() : "";
        switch (type) {
            case "dataset" -> resourceAccessService.requireDatasetManage(resourceId);
            case "datasource" -> resourceAccessService.requireDataSourceManage(resourceId);
            default -> {
                BiDashboard dashboard = resourceGuard.requireDashboard(resourceId);
                resourceAccessService.requireDashboardManage(dashboard);
            }
        }
    }
}
