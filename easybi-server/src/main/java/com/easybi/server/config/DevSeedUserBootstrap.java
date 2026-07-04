package com.easybi.server.config;

import com.easybi.common.constants.PermissionCatalog;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiUserMapper;
import com.easybi.server.security.SeedCredentials;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * dev 环境：Flyway 不插入种子用户，启动时补回演示 admin/viewer（与旧 V2 用户数据等价，仅本地开发）。
 */
@Component
@Profile("dev")
public class DevSeedUserBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DevSeedUserBootstrap.class);

    private final BiUserMapper userMapper;
    private final JdbcTemplate jdbcTemplate;
    private final boolean resetSeedPassword;

    public DevSeedUserBootstrap(
            BiUserMapper userMapper,
            JdbcTemplate jdbcTemplate,
            @Value("${easybi.dev.seed.reset-password:false}") boolean resetSeedPassword) {
        this.userMapper = userMapper;
        this.jdbcTemplate = jdbcTemplate;
        this.resetSeedPassword = resetSeedPassword;
    }

    @Override
    public void run(ApplicationArguments args) {
        removeDuplicateSeedUsers();
        ensureDefaultAdminRolePermissions();
        ensureDemoUser("user-admin", "admin", SeedCredentials.ADMIN_HASH, null, "role-admin");
        ensureDemoUser("user-viewer", "viewer", SeedCredentials.VIEWER_HASH, viewerDataScope(), "role-viewer");
    }

    /** 历史迁移可能留下同名 admin/viewer，导致登录 Ambiguous username。 */
    private void removeDuplicateSeedUsers() {
        int removedAdmin = jdbcTemplate.update(
                "DELETE FROM bi_user WHERE username = 'admin' AND id <> 'user-admin'");
        int removedViewer = jdbcTemplate.update(
                "DELETE FROM bi_user WHERE username = 'viewer' AND id <> 'user-viewer'");
        if (removedAdmin > 0 || removedViewer > 0) {
            log.warn("Removed duplicate seed users (admin={}, viewer={})", removedAdmin, removedViewer);
        }
    }

    /** 本地库若仍为旧 V1 admin 权限，补全 user:manage / role:manage（无需单独 V2 迁移）。 */
    private void ensureDefaultAdminRolePermissions() {
        int updated = jdbcTemplate.update(
                "UPDATE bi_role SET permissions = ? WHERE id = 'role-admin' AND permissions <> ?",
                PermissionCatalog.ADMIN_ROLE_JSON,
                PermissionCatalog.ADMIN_ROLE_JSON);
        if (updated > 0) {
            log.info("Dev admin role permissions synced (user:manage / role:manage)");
        }
    }

    private void ensureDemoUser(String id, String username, String passwordHash,
                                String dataScopeJson, String roleId) {
        BiUser existing = userMapper.selectById(id);
        if (existing == null) {
            BiUser user = new BiUser();
            user.setId(id);
            user.setUsername(username);
            user.setPasswordHash(passwordHash);
            user.setDisplayName(username.equals("admin") ? "Administrator" : "Viewer");
            user.setStatus("active");
            user.setDataScope(dataScopeJson);
            userMapper.insert(user);
            log.info("Dev demo user created: {} / {}123", username, username);
        } else if (resetSeedPassword && !passwordHash.equals(existing.getPasswordHash())) {
            existing.setPasswordHash(passwordHash);
            existing.setStatus("active");
            userMapper.updateById(existing);
            log.info("Dev demo user password reset to seed: {} / {}123", username, username);
        }
        Long roleCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM bi_user_role WHERE user_id = ? AND role_id = ?",
                Long.class, id, roleId);
        if (roleCount == null || roleCount == 0) {
            jdbcTemplate.update("INSERT INTO bi_user_role (user_id, role_id) VALUES (?, ?)", id, roleId);
        }
    }

    private static String viewerDataScope() {
        return """
                {"logic":"and","rules":[{"field":"region","op":"in","values":["华东","华南"]}]}\
                """;
    }
}
