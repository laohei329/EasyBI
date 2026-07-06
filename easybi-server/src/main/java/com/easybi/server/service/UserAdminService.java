package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.exception.BizException;
import com.easybi.server.audit.Audited;
import com.easybi.server.dto.RoleOption;
import com.easybi.server.dto.UserCreateRequest;
import com.easybi.server.dto.UserResponse;
import com.easybi.server.dto.UserUpdateRequest;
import com.easybi.server.entity.BiRole;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiRoleMapper;
import com.easybi.server.mapper.BiUserMapper;
import com.easybi.server.mapper.BiUserRoleMapper;
import com.easybi.server.mapper.UserRoleAssignment;
import com.easybi.server.security.AdminGuardService;
import com.easybi.server.security.SeedCredentials;
import com.easybi.server.security.UserContextService;
import com.easybi.server.security.ActiveAccessTokenService;
import com.easybi.server.service.query.QueryCacheInvalidator;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class UserAdminService {

    private final BiUserMapper userMapper;
    private final BiRoleMapper roleMapper;
    private final BiUserRoleMapper userRoleMapper;
    private final UserContextService userContextService;
    private final PasswordEncoder passwordEncoder;
    private final AdminGuardService adminGuardService;
    private final QueryCacheInvalidator queryCacheInvalidator;
    private final RefreshTokenService refreshTokenService;
    private final ActiveAccessTokenService activeAccessTokenService;

    public UserAdminService(BiUserMapper userMapper,
                            BiRoleMapper roleMapper,
                            BiUserRoleMapper userRoleMapper,
                            UserContextService userContextService,
                            PasswordEncoder passwordEncoder,
                            AdminGuardService adminGuardService,
                            QueryCacheInvalidator queryCacheInvalidator,
                            RefreshTokenService refreshTokenService,
                            ActiveAccessTokenService activeAccessTokenService) {
        this.userMapper = userMapper;
        this.roleMapper = roleMapper;
        this.userRoleMapper = userRoleMapper;
        this.userContextService = userContextService;
        this.passwordEncoder = passwordEncoder;
        this.adminGuardService = adminGuardService;
        this.queryCacheInvalidator = queryCacheInvalidator;
        this.refreshTokenService = refreshTokenService;
        this.activeAccessTokenService = activeAccessTokenService;
    }

    public List<UserResponse> list() {
        List<BiUser> users = userMapper.selectList(new LambdaQueryWrapper<BiUser>()
                .orderByAsc(BiUser::getUsername));
        if (users.isEmpty()) {
            return List.of();
        }
        List<String> userIds = users.stream().map(BiUser::getId).toList();
        Map<String, List<BiRole>> rolesByUserId = loadRolesByUserIds(userIds);
        return users.stream()
                .map(user -> toResponse(user, rolesByUserId.getOrDefault(user.getId(), List.of())))
                .toList();
    }

    public List<RoleOption> listRoleOptions() {
        return roleMapper.selectList(new LambdaQueryWrapper<BiRole>()
                        .orderByAsc(BiRole::getName))
                .stream()
                .map(r -> new RoleOption(r.getId(), r.getName()))
                .toList();
    }

    public UserResponse get(String id) {
        return toResponse(requireUser(id));
    }

    @Transactional
    @Audited(action = "user.create", resourceType = "user", resourceId = "#result.id()")
    public UserResponse create(UserCreateRequest request) {
        String username = request.username().trim();
        assertUsernameAvailable(username, null);
        rejectSeedPassword(request.password());
        List<BiRole> roles = resolveRoles(request.roleIds());
        adminGuardService.ensureCallerCanAssignAdminRole(roles, userContextService.currentUserId());

        String userId = UUID.randomUUID().toString();
        BiUser user = new BiUser();
        user.setId(userId);
        user.setUsername(username);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setDisplayName(resolveDisplayName(username, request.displayName()));
        user.setStatus("active");
        userMapper.insert(user);
        bindRoles(userId, roles);
        return toResponse(user);
    }

    @Transactional
    @Audited(action = "user.update", resourceType = "user", resourceId = "#id")
    public UserResponse update(String id, UserUpdateRequest request) {
        BiUser user = requireUser(id);
        forbidSelfMutation(id, "Cannot modify your own account here");

        if (request.displayName() != null) {
            user.setDisplayName(resolveDisplayName(user.getUsername(), request.displayName()));
        }
        boolean statusDisabled = false;
        if (request.status() != null && !request.status().isBlank()) {
            String status = request.status().trim().toLowerCase();
            if (!"active".equals(status) && !"disabled".equals(status)) {
                throw new BizException(400, "status must be active or disabled");
            }
            adminGuardService.ensureActiveAdminIfDisabling(id, status);
            if ("disabled".equals(status)) {
                statusDisabled = true;
            }
            user.setStatus(status);
        }
        boolean passwordChanged = false;
        if (request.password() != null && !request.password().isBlank()) {
            rejectSeedPassword(request.password());
            user.setPasswordHash(passwordEncoder.encode(request.password()));
            passwordChanged = true;
        }
        userMapper.updateById(user);

        boolean rolesChanged = false;
        if (request.roleIds() != null) {
            List<BiRole> roles = resolveRoles(request.roleIds());
            adminGuardService.ensureCallerCanAssignAdminRole(roles, userContextService.currentUserId());
            adminGuardService.ensureAdminRoleRetained(user.getId(), roles);
            userRoleMapper.deleteByUserId(user.getId());
            bindRoles(user.getId(), roles);
            rolesChanged = true;
        }
        if (passwordChanged || rolesChanged || statusDisabled) {
            revokeUserSessions(id);
            queryCacheInvalidator.evictByUser(id);
        }
        return toResponse(requireUser(id));
    }

    @Transactional
    @Audited(action = "user.disable", resourceType = "user", resourceId = "#id")
    public void disable(String id) {
        BiUser user = requireUser(id);
        forbidSelfMutation(id, "Cannot disable your own account");
        adminGuardService.ensureNotLastActiveAdmin(id);
        user.setStatus("disabled");
        userMapper.updateById(user);
        revokeUserSessions(id);
        queryCacheInvalidator.evictByUser(id);
    }

    private void revokeUserSessions(String userId) {
        refreshTokenService.revokeAllForUser(userId);
        activeAccessTokenService.invalidateUser(userId);
    }

    private void rejectSeedPassword(String plainPassword) {
        if (SeedCredentials.matchesKnownSeedPlainPassword(plainPassword, passwordEncoder)) {
            throw new BizException(400, "Cannot use default seed password");
        }
    }

    private BiUser requireUser(String id) {
        BiUser user = userMapper.selectById(id);
        if (user == null) {
            throw new BizException(404, "User not found");
        }
        return user;
    }

    private void forbidSelfMutation(String targetUserId, String message) {
        if (targetUserId.equals(userContextService.currentUserId())) {
            throw new BizException(400, message);
        }
    }

    private void assertUsernameAvailable(String username, String excludeUserId) {
        BiUser existing = userMapper.selectOne(new LambdaQueryWrapper<BiUser>()
                .eq(BiUser::getUsername, username));
        if (existing != null && (excludeUserId == null || !excludeUserId.equals(existing.getId()))) {
            throw new BizException(409, "Username already exists");
        }
    }

    private List<BiRole> resolveRoles(List<String> roleIds) {
        if (roleIds == null || roleIds.isEmpty()) {
            throw new BizException(400, "At least one role is required");
        }
        Set<String> unique = new LinkedHashSet<>();
        for (String roleId : roleIds) {
            if (roleId != null && !roleId.isBlank()) {
                unique.add(roleId.trim());
            }
        }
        if (unique.isEmpty()) {
            throw new BizException(400, "At least one role is required");
        }
        List<BiRole> roles = new ArrayList<>();
        for (String roleId : unique) {
            BiRole role = roleMapper.selectById(roleId);
            if (role == null) {
                throw new BizException(400, "Invalid role: " + roleId);
            }
            roles.add(role);
        }
        return roles;
    }

    private void bindRoles(String userId, List<BiRole> roles) {
        for (BiRole role : roles) {
            userRoleMapper.insert(userId, role.getId());
        }
    }

    private Map<String, List<BiRole>> loadRolesByUserIds(List<String> userIds) {
        List<UserRoleAssignment> assignments = userRoleMapper.findAssignmentsByUserIds(userIds);
        if (assignments.isEmpty()) {
            return Map.of();
        }
        Set<String> roleIds = assignments.stream()
                .map(UserRoleAssignment::getRoleId)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        Map<String, BiRole> roleById = roleMapper.selectBatchIds(roleIds).stream()
                .collect(Collectors.toMap(BiRole::getId, r -> r, (a, b) -> a, LinkedHashMap::new));
        Map<String, List<BiRole>> rolesByUserId = new LinkedHashMap<>();
        for (UserRoleAssignment assignment : assignments) {
            BiRole role = roleById.get(assignment.getRoleId());
            if (role != null) {
                rolesByUserId.computeIfAbsent(assignment.getUserId(), ignored -> new ArrayList<>()).add(role);
            }
        }
        return rolesByUserId;
    }

    private UserResponse toResponse(BiUser user) {
        return toResponse(user, roleMapper.findByUserId(user.getId()));
    }

    private UserResponse toResponse(BiUser user, List<BiRole> roles) {
        return new UserResponse(
                user.getId(),
                user.getUsername(),
                user.getDisplayName(),
                user.getStatus(),
                roles.stream().map(BiRole::getId).toList(),
                roles.stream().map(BiRole::getName).toList());
    }

    private static String resolveDisplayName(String username, String displayName) {
        if (displayName != null && !displayName.isBlank()) {
            return displayName.trim();
        }
        return username;
    }
}
