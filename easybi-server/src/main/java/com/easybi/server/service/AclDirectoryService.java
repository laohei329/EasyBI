package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.server.dto.AclSubjectOption;
import com.easybi.server.dto.AclSubjectsResponse;
import com.easybi.server.entity.BiRole;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiRoleMapper;
import com.easybi.server.mapper.BiUserMapper;
import com.easybi.server.security.UserContextService;
import org.springframework.stereotype.Service;

import java.util.List;

/** 当前租户内用户/角色只读目录，供 ACL 授权 UI 下拉选择。 */
@Service
public class AclDirectoryService {

    private final BiUserMapper userMapper;
    private final BiRoleMapper roleMapper;
    private final UserContextService userContextService;

    public AclDirectoryService(BiUserMapper userMapper,
                               BiRoleMapper roleMapper,
                               UserContextService userContextService) {
        this.userMapper = userMapper;
        this.roleMapper = roleMapper;
        this.userContextService = userContextService;
    }

    public AclSubjectsResponse listSubjects() {
        String tenantId = userContextService.currentTenantId();
        List<AclSubjectOption> users = userMapper.selectList(new LambdaQueryWrapper<BiUser>()
                        .eq(BiUser::getTenantId, tenantId)
                        .eq(BiUser::getStatus, "active")
                        .orderByAsc(BiUser::getUsername))
                .stream()
                .map(u -> new AclSubjectOption(
                        "user",
                        u.getId(),
                        formatUserLabel(u)))
                .toList();
        List<AclSubjectOption> roles = roleMapper.selectList(new LambdaQueryWrapper<BiRole>()
                        .eq(BiRole::getTenantId, tenantId)
                        .orderByAsc(BiRole::getName))
                .stream()
                .map(r -> new AclSubjectOption(
                        "role",
                        r.getId(),
                        r.getName() + (r.getDescription() != null && !r.getDescription().isBlank()
                                ? " — " + r.getDescription()
                                : "")))
                .toList();
        return new AclSubjectsResponse(users, roles);
    }

    private static String formatUserLabel(BiUser user) {
        String display = user.getDisplayName();
        if (display != null && !display.isBlank() && !display.equals(user.getUsername())) {
            return user.getUsername() + " (" + display + ")";
        }
        return user.getUsername();
    }
}
