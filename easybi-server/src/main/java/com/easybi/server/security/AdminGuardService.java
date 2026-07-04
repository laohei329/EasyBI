package com.easybi.server.security;

import com.easybi.common.constants.BuiltinRoles;
import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiRole;
import com.easybi.server.mapper.BiUserRoleMapper;
import org.springframework.stereotype.Service;

import java.util.List;

/** 防止移除或停用最后一个 active 管理员。 */
@Service
public class AdminGuardService {

    private final BiUserRoleMapper userRoleMapper;

    public AdminGuardService(BiUserRoleMapper userRoleMapper) {
        this.userRoleMapper = userRoleMapper;
    }

    public boolean userHasAdminRole(String userId) {
        return BuiltinRoles.hasAdminPrivilege(userRoleMapper.findRoleIdsByUserId(userId));
    }

    public void ensureNotLastActiveAdmin(String userId) {
        if (!userHasAdminRole(userId)) {
            return;
        }
        if (userRoleMapper.countActiveUsersByRoleId(BuiltinRoles.ADMIN_ROLE_ID) <= 1) {
            throw new BizException(400, "Cannot remove or disable the last active administrator");
        }
    }

    public void ensureAdminRoleRetained(String userId, List<BiRole> proposedRoles) {
        if (!userHasAdminRole(userId)) {
            return;
        }
        boolean willRetainAdmin = proposedRoles.stream()
                .anyMatch(r -> BuiltinRoles.isAdminRoleId(r.getId()));
        if (!willRetainAdmin) {
            ensureNotLastActiveAdmin(userId);
        }
    }

    public void ensureActiveAdminIfDisabling(String userId, String proposedStatus) {
        if (proposedStatus != null && "disabled".equalsIgnoreCase(proposedStatus.trim())) {
            ensureNotLastActiveAdmin(userId);
        }
    }
}
