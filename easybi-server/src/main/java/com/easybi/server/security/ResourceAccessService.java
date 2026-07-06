package com.easybi.server.security;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.constants.BuiltinRoles;
import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiChart;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.entity.BiDataset;
import com.easybi.server.entity.BiResourcePermission;
import com.easybi.server.mapper.BiChartMapper;
import com.easybi.server.mapper.BiResourcePermissionMapper;
import com.easybi.server.validation.layout.DashboardFilterFieldPolicy;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * 资源 ACL（bi_resource_permission）：dashboard / dataset / datasource 访问控制。
 * <p>持有内置 {@code role-admin}（{@link com.easybi.common.constants.BuiltinRoles#ADMIN_ROLE_ID}）
 * 的用户为系统管理员：跳过全部资源 ACL 检查（含 deny 规则），以便运维与紧急恢复。
 * 非管理员用户：须通过 deny / allow 判定；资源已配置 ACL 时，全局 RBAC 权限不能替代显式 allow。
 */
@Service
public class ResourceAccessService {

    private static final String ACL_CACHE_ATTR =
            ResourceAccessService.class.getName() + ".aclCache";

    private final BiResourcePermissionMapper permissionMapper;
    private final BiChartMapper chartMapper;
    private final ObjectMapper objectMapper;
    private final PermissionChecker permissionChecker;
    private final UserContextService userContextService;
    private final ResourceGuard resourceGuard;

    public ResourceAccessService(BiResourcePermissionMapper permissionMapper,
                                 BiChartMapper chartMapper,
                                 ObjectMapper objectMapper,
                                 PermissionChecker permissionChecker,
                                 UserContextService userContextService,
                                 ResourceGuard resourceGuard) {
        this.permissionMapper = permissionMapper;
        this.chartMapper = chartMapper;
        this.objectMapper = objectMapper;
        this.permissionChecker = permissionChecker;
        this.userContextService = userContextService;
        this.resourceGuard = resourceGuard;
    }

    /** 公开链接读盘：登录 + 有效 token 上下文即可，仍尊重 deny ACL。 */
    public void requireDashboardViewViaPublishLink(BiDashboard dashboard) {
        if (isAdmin()) {
            return;
        }
        if (hasDeny("dashboard", dashboard.getId())) {
            throw new BizException(403, "Access denied by resource ACL");
        }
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
        if (!dashboard.published()) {
            throw new BizException(403, "Dashboard is not published");
        }
        if (hasConfiguredAcl("dashboard", dashboard.getId())) {
            throw new BizException(403, "Access denied by resource ACL");
        }
        permissionChecker.requirePermission("dashboard:view");
    }

    public void requireDashboardEdit(BiDashboard dashboard) {
        requireDashboardWrite(dashboard, true);
    }

    /** 发布/删除/ACL 管理等高风险写操作：仅资源 manage ACL（或全局 manage 回退）。 */
    public void requireDashboardManage(BiDashboard dashboard) {
        requireDashboardWrite(dashboard, false);
    }

    private void requireDashboardWrite(BiDashboard dashboard, boolean allowEditLevel) {
        if (isAdmin()) {
            return;
        }
        if (hasDeny("dashboard", dashboard.getId())) {
            throw new BizException(403, "Access denied by resource ACL");
        }
        if (allowEditLevel) {
            if (hasAllow("dashboard", dashboard.getId(), "edit", "manage")) {
                return;
            }
        } else if (hasAllow("dashboard", dashboard.getId(), "manage")) {
            return;
        }
        if (hasConfiguredAcl("dashboard", dashboard.getId())) {
            throw new BizException(403, "Access denied by resource ACL");
        }
        permissionChecker.requirePermission("dashboard:manage");
    }

    /** 读访问：优先 view ACL；全局 manage 用户在 view 失败时再尝试 manage ACL（含未发布草稿）。 */
    public void requireDashboardRead(BiDashboard dashboard) {
        if (isAdmin()) {
            return;
        }
        try {
            requireDashboardView(dashboard);
            return;
        } catch (BizException e) {
            if (!permissionChecker.hasPermission("dashboard:manage")) {
                throw e;
            }
        }
        requireDashboardEdit(dashboard);
    }

    /** 列表过滤：当前用户是否可编辑该仪表盘（edit/manage ACL，不抛异常） */
    public boolean canDashboardEdit(BiDashboard dashboard) {
        try {
            requireDashboardEdit(dashboard);
            return true;
        } catch (BizException e) {
            return false;
        }
    }

    /** 列表过滤：当前用户是否可发布/删除该仪表盘（manage ACL，不抛异常） */
    public boolean canDashboardManage(BiDashboard dashboard) {
        try {
            requireDashboardManage(dashboard);
            return true;
        } catch (BizException e) {
            return false;
        }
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

    /** 列表过滤：当前用户是否可编辑该数据集（不抛异常） */
    public boolean canDatasetEdit(String datasetId) {
        try {
            requireDatasetEdit(datasetId);
            return true;
        } catch (BizException e) {
            return false;
        }
    }

    /** 列表过滤：当前用户是否可删除/管理 ACL（不抛异常） */
    public boolean canDatasetManage(String datasetId) {
        try {
            requireDatasetManage(datasetId);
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
        requireDatasetView(datasetId, null);
    }

    public void requireDatasetView(String datasetId, String linkedDashboardId) {
        if (datasetId == null || datasetId.isBlank()) {
            return;
        }
        String publishDashboardId = PublishedDashboardRequestContext.currentDashboardId();
        if (publishDashboardId != null
                && (linkedDashboardId == null || publishDashboardId.equals(linkedDashboardId))) {
            requireDatasetViewViaPublishLink(publishDashboardId, datasetId);
            return;
        }
        resourceGuard.requireDataset(datasetId);
        if (isAdmin()) {
            return;
        }
        if (hasDeny("dataset", datasetId)) {
            throw new BizException(403, "Access denied by resource ACL");
        }
        if (hasAllow("dataset", datasetId, "view", "edit", "manage")) {
            return;
        }
        if (hasConfiguredAcl("dataset", datasetId)) {
            throw new BizException(403, "Forbidden: dataset access denied by resource ACL");
        }
        if (!permissionChecker.hasPermission("dataset:view")
                && !permissionChecker.hasPermission("dataset:manage")) {
            throw new BizException(403, "Forbidden: dataset access required");
        }
    }

    /** 列表过滤：当前用户是否可编辑该数据源（不抛异常） */
    public boolean canDataSourceEdit(String sourceId) {
        try {
            requireDataSourceEdit(sourceId);
            return true;
        } catch (BizException e) {
            return false;
        }
    }

    /** 列表过滤：当前用户是否可删除/管理 ACL（不抛异常） */
    public boolean canDataSourceManage(String sourceId) {
        try {
            requireDataSourceManage(sourceId);
            return true;
        } catch (BizException e) {
            return false;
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
        requireDataSourceView(sourceId, null);
    }

    /** @param linkedDatasetId 公开链接查数时传入，用于校验数据源属于该盘引用数据集 */
    public void requireDataSourceView(String sourceId, String linkedDatasetId) {
        if (sourceId == null || sourceId.isBlank()) {
            return;
        }
        String publishDashboardId = PublishedDashboardRequestContext.currentDashboardId();
        if (publishDashboardId != null && linkedDatasetId != null && !linkedDatasetId.isBlank()) {
            requireDataSourceViewViaPublishLink(publishDashboardId, sourceId, linkedDatasetId);
            return;
        }
        resourceGuard.requireDataSource(sourceId);
        if (isAdmin()) {
            return;
        }
        if (hasDeny("datasource", sourceId)) {
            throw new BizException(403, "Access denied by resource ACL");
        }
        if (hasAllow("datasource", sourceId, "view", "edit", "manage")) {
            return;
        }
        if (hasConfiguredAcl("datasource", sourceId)) {
            throw new BizException(403, "Forbidden: data source access denied by resource ACL");
        }
        if (!permissionChecker.hasPermission("datasource:view")
                && !permissionChecker.hasPermission("datasource:manage")) {
            throw new BizException(403, "Forbidden: data source access required");
        }
    }

    public void requireDatasetEdit(String datasetId) {
        requireDatasetWrite(datasetId, true);
    }

    public void requireDatasetManage(String datasetId) {
        requireDatasetWrite(datasetId, false);
    }

    private void requireDatasetWrite(String datasetId, boolean allowEditLevel) {
        if (datasetId == null || datasetId.isBlank()) {
            return;
        }
        resourceGuard.requireDataset(datasetId);
        if (isAdmin()) {
            return;
        }
        if (hasDeny("dataset", datasetId)) {
            throw new BizException(403, "Access denied by resource ACL");
        }
        if (allowEditLevel) {
            if (hasAllow("dataset", datasetId, "edit", "manage")) {
                return;
            }
        } else if (hasAllow("dataset", datasetId, "manage")) {
            return;
        }
        if (hasConfiguredAcl("dataset", datasetId)) {
            throw new BizException(403, "Access denied by resource ACL");
        }
        permissionChecker.requirePermission("dataset:manage");
    }

    public void requireDataSourceEdit(String sourceId) {
        requireDataSourceWrite(sourceId, true);
    }

    public void requireDataSourceManage(String sourceId) {
        requireDataSourceWrite(sourceId, false);
    }

    private void requireDataSourceWrite(String sourceId, boolean allowEditLevel) {
        if (sourceId == null || sourceId.isBlank()) {
            return;
        }
        resourceGuard.requireDataSource(sourceId);
        if (isAdmin()) {
            return;
        }
        if (hasDeny("datasource", sourceId)) {
            throw new BizException(403, "Access denied by resource ACL");
        }
        if (allowEditLevel) {
            if (hasAllow("datasource", sourceId, "edit", "manage")) {
                return;
            }
        } else if (hasAllow("datasource", sourceId, "manage")) {
            return;
        }
        if (hasConfiguredAcl("datasource", sourceId)) {
            throw new BizException(403, "Access denied by resource ACL");
        }
        permissionChecker.requirePermission("datasource:manage");
    }

    public boolean isCallerAdmin() {
        return isAdmin();
    }

    /**
     * 当前用户在该资源上的有效 ACL 级别（admin 视为 manage）。
     * 资源无 ACL 时回退全局 *:manage RBAC。
     */
    public String callerEffectiveAclLevel(String resourceType, String resourceId) {
        if (isAdmin()) {
            return "manage";
        }
        String type = resourceType != null ? resourceType.trim().toLowerCase() : "";
        int best = highestAllowRank(type, resourceId);
        if (hasConfiguredAcl(type, resourceId)) {
            if (best == 0) {
                throw new BizException(403, "Access denied by resource ACL");
            }
            return rankToLevel(best);
        }
        String globalManage = switch (type) {
            case "dataset" -> "dataset:manage";
            case "datasource" -> "datasource:manage";
            default -> "dashboard:manage";
        };
        if (permissionChecker.hasPermission(globalManage)) {
            return "manage";
        }
        return rankToLevel(best);
    }

    private static String rankToLevel(int rank) {
        return switch (rank) {
            case 3 -> "manage";
            case 2 -> "edit";
            case 1 -> "view";
            default -> "none";
        };
    }

    private int highestAllowRank(String resourceType, String resourceId) {
        if (hasAllow(resourceType, resourceId, "manage")) {
            return 3;
        }
        if (hasAllow(resourceType, resourceId, "edit")) {
            return 2;
        }
        if (hasAllow(resourceType, resourceId, "view")) {
            return 1;
        }
        return 0;
    }

    private boolean hasConfiguredAcl(String resourceType, String resourceId) {
        return !loadForResource(resourceType, resourceId).isEmpty();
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

  @SuppressWarnings("unchecked")
    private List<BiResourcePermission> loadForResource(String resourceType, String resourceId) {
        String cacheKey = resourceType + ":" + resourceId;
        ServletRequestAttributes attributes =
                (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
        if (attributes != null) {
            HttpServletRequest request = attributes.getRequest();
            Object cached = request.getAttribute(ACL_CACHE_ATTR);
            Map<String, List<BiResourcePermission>> cache;
            if (cached instanceof Map<?, ?> map) {
                cache = (Map<String, List<BiResourcePermission>>) map;
            } else {
                cache = new HashMap<>();
                request.setAttribute(ACL_CACHE_ATTR, cache);
            }
            return cache.computeIfAbsent(cacheKey, k -> queryAcl(resourceType, resourceId));
        }
        return queryAcl(resourceType, resourceId);
    }

    private List<BiResourcePermission> queryAcl(String resourceType, String resourceId) {
        return permissionMapper.selectList(new LambdaQueryWrapper<BiResourcePermission>()
                .eq(BiResourcePermission::getResourceType, resourceType)
                .eq(BiResourcePermission::getResourceId, resourceId));
    }

    private boolean matchesSubject(BiResourcePermission p, EasyBiUserDetails user) {
        if ("user".equalsIgnoreCase(p.getSubjectType())) {
            return user.getUserId().equals(p.getSubjectId());
        }
        if ("role".equalsIgnoreCase(p.getSubjectType())) {
            return user.getRoleIds().stream().anyMatch(id -> id.equalsIgnoreCase(p.getSubjectId()));
        }
        return false;
    }

    private boolean isAdmin() {
        EasyBiUserDetails user = currentUser();
        return user != null && BuiltinRoles.hasAdminPrivilege(user.getRoleIds());
    }

    private EasyBiUserDetails currentUser() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof EasyBiUserDetails d) {
            return d;
        }
        return null;
    }

    private void requireDatasetViewViaPublishLink(String dashboardId, String datasetId) {
        assertDatasetOnPublishedDashboard(dashboardId, datasetId);
        if (isAdmin()) {
            return;
        }
        if (hasDeny("dataset", datasetId)) {
            throw new BizException(403, "Access denied by resource ACL");
        }
    }

    private void requireDataSourceViewViaPublishLink(
            String dashboardId, String sourceId, String datasetId) {
        BiDataset dataset = resourceGuard.requireDataset(datasetId);
        if (!sourceId.equals(dataset.getSourceId())) {
            throw new BizException(403, "Forbidden: data source access denied");
        }
        requireDatasetViewViaPublishLink(dashboardId, datasetId);
        if (isAdmin()) {
            return;
        }
        if (hasDeny("datasource", sourceId)) {
            throw new BizException(403, "Access denied by resource ACL");
        }
    }

    private void assertDatasetOnPublishedDashboard(String dashboardId, String datasetId) {
        BiDashboard dashboard = resourceGuard.requireDashboard(dashboardId);
        if (!dashboard.published()) {
            throw new BizException(403, "Dashboard is not published");
        }
        var charts = chartMapper.selectList(new com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper<BiChart>()
                .eq(BiChart::getDashboardId, dashboardId));
        JsonNode layout = parseLayout(dashboard.getLayoutConfig());
        if (!DashboardFilterFieldPolicy.isDatasetReferenced(layout, charts, datasetId)) {
            throw new BizException(403, "Dataset is not used by this dashboard");
        }
    }

    private JsonNode parseLayout(String json) {
        if (json == null || json.isBlank()) {
            return objectMapper.createObjectNode();
        }
        try {
            return objectMapper.readTree(json);
        } catch (Exception e) {
            return objectMapper.createObjectNode();
        }
    }
}
