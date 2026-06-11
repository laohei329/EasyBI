package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiRole;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiRoleMapper;
import com.easybi.server.mapper.BiUserMapper;
import com.easybi.server.mapper.BiUserRoleMapper;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.UUID;

/**
 * 新租户初始化：默认 admin/viewer 角色 + 首个管理员账号。
 */
@Service
public class TenantBootstrapService {

    private static final String ADMIN_PERMISSIONS =
            "[\"datasource:manage\",\"dataset:manage\",\"dashboard:manage\",\"dashboard:view\",\"audit:view\"]";
    private static final String VIEWER_PERMISSIONS =
            "[\"datasource:view\",\"dataset:view\",\"dashboard:view\"]";

    private final BiRoleMapper roleMapper;
    private final BiUserMapper userMapper;
    private final BiUserRoleMapper userRoleMapper;
    private final PasswordEncoder passwordEncoder;

    public TenantBootstrapService(BiRoleMapper roleMapper,
                                  BiUserMapper userMapper,
                                  BiUserRoleMapper userRoleMapper,
                                  PasswordEncoder passwordEncoder) {
        this.roleMapper = roleMapper;
        this.userMapper = userMapper;
        this.userRoleMapper = userRoleMapper;
        this.passwordEncoder = passwordEncoder;
    }

    /**
     * @return 创建的管理员用户名
     */
    public String bootstrapAdmin(String tenantId, String adminUsername, String adminPassword, String adminDisplayName) {
        String username = adminUsername != null && !adminUsername.isBlank()
                ? adminUsername.trim()
                : "admin";
        if (username.length() < 2) {
            throw new BizException(400, "adminUsername too short");
        }
        if (adminPassword == null || adminPassword.length() < 6) {
            throw new BizException(400, "adminPassword must be at least 6 characters");
        }
        if (userMapper.selectOne(new LambdaQueryWrapper<BiUser>()
                .eq(BiUser::getTenantId, tenantId)
                .eq(BiUser::getUsername, username)) != null) {
            throw new BizException(409, "Admin username already exists in tenant");
        }

        String adminRoleId = tenantId + "-role-admin";
        String viewerRoleId = tenantId + "-role-viewer";
        insertRole(adminRoleId, tenantId, "admin", "Tenant administrator", ADMIN_PERMISSIONS);
        insertRole(viewerRoleId, tenantId, "viewer", "Read-only viewer", VIEWER_PERMISSIONS);

        String userId = UUID.randomUUID().toString();
        BiUser admin = new BiUser();
        admin.setId(userId);
        admin.setTenantId(tenantId);
        admin.setUsername(username);
        admin.setPasswordHash(passwordEncoder.encode(adminPassword));
        admin.setDisplayName(adminDisplayName != null && !adminDisplayName.isBlank()
                ? adminDisplayName.trim()
                : username);
        admin.setStatus("active");
        userMapper.insert(admin);
        userRoleMapper.insert(userId, adminRoleId);
        return username;
    }

    private void insertRole(String id, String tenantId, String name, String description, String permissions) {
        BiRole role = new BiRole();
        role.setId(id);
        role.setTenantId(tenantId);
        role.setName(name);
        role.setDescription(description);
        role.setPermissions(permissions);
        roleMapper.insert(role);
    }
}
