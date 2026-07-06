package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.constants.BuiltinRoles;
import com.easybi.common.exception.BizException;
import com.easybi.server.config.JwtProperties;
import com.easybi.server.dto.AuthResult;
import com.easybi.server.dto.AuthSessionResponse;
import com.easybi.server.dto.ChangePasswordRequest;
import com.easybi.server.dto.LoginRequest;
import com.easybi.server.entity.BiRole;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiRoleMapper;
import com.easybi.server.mapper.BiUserMapper;
import com.easybi.server.audit.Audited;
import com.easybi.server.security.ActiveAccessTokenService;
import com.easybi.server.security.AuthCookieService;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.JwtTokenProvider;
import com.easybi.server.security.LiveSessionAuthorityService;
import com.easybi.server.security.RolePermissionResolver;
import com.easybi.server.security.SeedCredentials;
import com.easybi.server.service.query.QueryCacheInvalidator;
import io.jsonwebtoken.Claims;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import jakarta.servlet.http.HttpServletRequest;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Service
public class AuthService {

    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider jwtTokenProvider;
    private final JwtProperties jwtProperties;
    private final BiUserMapper userMapper;
    private final BiRoleMapper roleMapper;
    private final RolePermissionResolver permissionResolver;
    private final RefreshTokenService refreshTokenService;
    private final Environment environment;
    private final PasswordEncoder passwordEncoder;
    private final LoginRateLimiter loginRateLimiter;
    private final LiveSessionAuthorityService liveSessionAuthorityService;
    private final AuthCookieService authCookieService;
    private final SessionTokenIssuer sessionTokenIssuer;
    private final ActiveAccessTokenService activeAccessTokenService;
    private final QueryCacheInvalidator queryCacheInvalidator;

    public AuthService(AuthenticationManager authenticationManager,
                       JwtTokenProvider jwtTokenProvider,
                       JwtProperties jwtProperties,
                       BiUserMapper userMapper,
                       BiRoleMapper roleMapper,
                       RolePermissionResolver permissionResolver,
                       RefreshTokenService refreshTokenService,
                       Environment environment,
                       PasswordEncoder passwordEncoder,
                       LoginRateLimiter loginRateLimiter,
                       LiveSessionAuthorityService liveSessionAuthorityService,
                       AuthCookieService authCookieService,
                       SessionTokenIssuer sessionTokenIssuer,
                       ActiveAccessTokenService activeAccessTokenService,
                       QueryCacheInvalidator queryCacheInvalidator) {
        this.authenticationManager = authenticationManager;
        this.jwtTokenProvider = jwtTokenProvider;
        this.jwtProperties = jwtProperties;
        this.userMapper = userMapper;
        this.roleMapper = roleMapper;
        this.permissionResolver = permissionResolver;
        this.refreshTokenService = refreshTokenService;
        this.environment = environment;
        this.passwordEncoder = passwordEncoder;
        this.loginRateLimiter = loginRateLimiter;
        this.liveSessionAuthorityService = liveSessionAuthorityService;
        this.authCookieService = authCookieService;
        this.sessionTokenIssuer = sessionTokenIssuer;
        this.activeAccessTokenService = activeAccessTokenService;
        this.queryCacheInvalidator = queryCacheInvalidator;
    }

    @Audited(action = "auth.login", resourceType = "user", resourceId = "#request.username()", logOnFailure = true)
    public AuthResult login(LoginRequest request, String clientKey) {
        loginRateLimiter.checkAllowed(clientKey);
        String username = request.username().trim();
        Authentication authentication = authenticateLogin(username, request.password());
        EasyBiUserDetails userDetails = (EasyBiUserDetails) authentication.getPrincipal();
        BiUser user = userMapper.selectById(userDetails.getUserId());
        if (user != null && SeedCredentials.isSeedPassword(user.getPasswordHash()) && isProdProfile()) {
            throw new BizException(403, "Default seed credentials are disabled in production");
        }
        refreshTokenService.revokeAllForUser(userDetails.getUserId());
        activeAccessTokenService.invalidateUser(userDetails.getUserId());
        AuthResult result = sessionTokenIssuer.issue(userDetails, user);
        List<String> warnings = loginWarnings(userDetails.getRoleIds(), userDetails.getPermissions());
        return warnings.isEmpty() ? result : result.withWarnings(warnings);
    }

    private Authentication authenticateLogin(String username, String password) {
        List<BiUser> candidates = userMapper.selectList(new LambdaQueryWrapper<BiUser>()
                .eq(BiUser::getUsername, username));
        if (candidates.size() > 1) {
            throw new BadCredentialsException("Ambiguous username");
        }
        return authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(username, password));
    }

    @Audited(action = "auth.changePassword", resourceType = "user", resourceId = "#result.session().username()")
    public AuthResult changePassword(ChangePasswordRequest request) {
        EasyBiUserDetails userDetails = currentUserDetails();
        BiUser user = userMapper.selectById(userDetails.getUserId());
        if (user == null) {
            throw new BizException(401, "Unauthorized");
        }
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BizException(400, "Current password is incorrect");
        }
        if (passwordEncoder.matches(request.newPassword(), user.getPasswordHash())) {
            throw new BizException(400, "New password must differ from current password");
        }
        if (SeedCredentials.matchesKnownSeedPlainPassword(request.newPassword(), passwordEncoder)) {
            throw new BizException(400, "New password must not be a default demo password");
        }
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userMapper.updateById(user);
        refreshTokenService.revokeAllForUser(userDetails.getUserId());
        activeAccessTokenService.invalidateUser(userDetails.getUserId());
        queryCacheInvalidator.evictByUser(userDetails.getUserId());
        return sessionTokenIssuer.issue(userDetails, user);
    }

    public void logout(HttpServletRequest request) {
        resolveLogoutUserId(request).ifPresent(userId -> {
            refreshTokenService.revokeAllForUser(userId);
            activeAccessTokenService.invalidateUser(userId);
            queryCacheInvalidator.evictByUser(userId);
        });
    }

    private Optional<String> resolveLogoutUserId(HttpServletRequest request) {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof EasyBiUserDetails details) {
            return Optional.of(details.getUserId());
        }
        return authCookieService.readRefreshToken(request).flatMap(token -> {
            try {
                Claims claims = jwtTokenProvider.parseClaims(token);
                return Optional.ofNullable(claims.get("uid", String.class));
            } catch (Exception e) {
                return Optional.empty();
            }
        });
    }

    public Optional<AuthSessionResponse> currentSession() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof EasyBiUserDetails userDetails)) {
            return Optional.empty();
        }
        AuthSessionResponse session = liveSessionAuthorityService.buildSessionResponse(userDetails.getUserId());
        return Optional.of(new AuthSessionResponse(
                session.tokenType(),
                jwtProperties.accessExpirationMinutes() * 60L,
                session.username(),
                session.displayName(),
                session.roles(),
                session.permissions(),
                session.mustChangePassword(),
                session.warnings()));
    }

    private EasyBiUserDetails currentUserDetails() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof EasyBiUserDetails details)) {
            throw new BizException(401, "Unauthorized");
        }
        return details;
    }

    private boolean isProdProfile() {
        return environment.acceptsProfiles(Profiles.of("prod"));
    }

    private static List<String> loginWarnings(List<String> roleIds, List<String> permissions) {
        boolean isAdmin = BuiltinRoles.hasAdminPrivilege(roleIds);
        boolean hasAuditView = permissions != null
                && permissions.stream().anyMatch("audit:view"::equals);
        if (!isAdmin || hasAuditView) {
            return List.of();
        }
        List<String> warnings = new ArrayList<>();
        warnings.add("当前管理员角色缺少 audit:view 权限，无法查看审计日志。请联系管理员在角色管理中补全权限后重新登录。");
        return warnings;
    }

    @Audited(action = "auth.refresh", resourceType = "user", resourceId = "#result.session().username()")
    public AuthResult refresh(String refreshToken, String clientKey) {
        loginRateLimiter.checkRefreshAllowed(clientKey);
        if (refreshToken == null || refreshToken.isBlank()) {
            throw new BizException(400, "refreshToken is required");
        }
        Claims claims;
        try {
            claims = jwtTokenProvider.parseClaims(refreshToken);
        } catch (Exception e) {
            throw new BizException(401, "Invalid refresh token");
        }
        if (!"refresh".equals(claims.get("type", String.class))) {
            throw new BizException(401, "Invalid refresh token");
        }
        String userId = claims.get("uid", String.class);
        String jti = claims.get("jti", String.class);
        if (jti == null || jti.isBlank()) {
            throw new BizException(401, "Invalid refresh token");
        }
        refreshTokenService.requireActive(jti, userId);

        BiUser user = userMapper.selectById(userId);
        if (user == null || !"active".equalsIgnoreCase(user.getStatus())) {
            throw new BizException(401, "Invalid refresh token");
        }

        if (!refreshTokenService.revokeIfActive(jti, userId)) {
            refreshTokenService.revokeAllForUser(userId);
            activeAccessTokenService.invalidateUser(userId);
            throw new BizException(401, "Invalid refresh token");
        }

        EasyBiUserDetails userDetails = liveSessionAuthorityService.resolveAuthenticationDetails(userId);
        return sessionTokenIssuer.issue(userDetails, user);
    }
}
