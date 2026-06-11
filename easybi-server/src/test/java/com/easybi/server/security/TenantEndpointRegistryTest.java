package com.easybi.server.security;

import com.easybi.server.controller.AuthController;
import com.easybi.server.controller.AuditController;
import com.easybi.server.controller.DataSourceController;
import com.easybi.server.controller.DatasetController;
import com.easybi.server.controller.DashboardController;
import com.easybi.server.controller.CategoryController;
import com.easybi.server.controller.ExportController;
import com.easybi.server.controller.HealthController;
import com.easybi.server.controller.PermissionController;
import com.easybi.server.controller.PublicDashboardController;
import com.easybi.server.controller.PublicQueryController;
import com.easybi.server.controller.QueryController;
import com.easybi.server.controller.TenantController;
import org.junit.jupiter.api.Test;
import org.springframework.web.bind.annotation.*;

import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * P4-103：租户隔离 API 漏网扫描 — 维护需 tenant 隔离与公开白名单的路由注册表。
 */
class TenantEndpointRegistryTest {

    private static final Set<Class<?>> PUBLIC_CONTROLLERS = Set.of(
            AuthController.class,
            HealthController.class,
            PublicDashboardController.class,
            PublicQueryController.class
    );

    private static final Set<Class<?>> PLATFORM_CONTROLLERS = Set.of(
            TenantController.class
    );

    /** 经 TenantGuard / currentTenantId 过滤的业务 Controller。 */
    private static final Set<Class<?>> TENANT_SCOPED_CONTROLLERS = Set.of(
            DataSourceController.class,
            DatasetController.class,
            DashboardController.class,
            QueryController.class,
            ExportController.class,
            PermissionController.class,
            AuditController.class,
            CategoryController.class
    );

    @Test
    void allRestControllersAreCategorized() {
        List<Class<?>> all = List.of(
                AuthController.class,
                HealthController.class,
                DataSourceController.class,
                DatasetController.class,
                DashboardController.class,
                QueryController.class,
                ExportController.class,
                PermissionController.class,
                AuditController.class,
                PublicDashboardController.class,
                PublicQueryController.class,
                TenantController.class,
                CategoryController.class
        );
        for (Class<?> controller : all) {
            assertTrue(
                    PUBLIC_CONTROLLERS.contains(controller)
                            || TENANT_SCOPED_CONTROLLERS.contains(controller)
                            || PLATFORM_CONTROLLERS.contains(controller),
                    () -> "Uncategorized controller for tenant scan: " + controller.getSimpleName());
        }
    }

    @Test
    void tenantScopedControllersExposeResourcePaths() {
        List<String> paths = new ArrayList<>();
        for (Class<?> controller : TENANT_SCOPED_CONTROLLERS) {
            RequestMapping typeMapping = controller.getAnnotation(RequestMapping.class);
            String base = typeMapping != null && typeMapping.value().length > 0
                    ? typeMapping.value()[0]
                    : "";
            for (Method method : controller.getDeclaredMethods()) {
                if (method.getAnnotation(GetMapping.class) != null
                        || method.getAnnotation(PostMapping.class) != null
                        || method.getAnnotation(PutMapping.class) != null
                        || method.getAnnotation(PatchMapping.class) != null
                        || method.getAnnotation(DeleteMapping.class) != null) {
                    paths.add(base);
                }
            }
        }
        assertTrue(paths.size() >= 6, "Expected multiple tenant-scoped HTTP mappings");
    }
}
