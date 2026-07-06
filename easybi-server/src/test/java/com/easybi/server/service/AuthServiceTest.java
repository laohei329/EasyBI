package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import com.easybi.common.exception.BizException;
import com.easybi.server.config.ExportProperties;
import com.easybi.server.config.JwtProperties;
import com.easybi.server.constants.ExportTaskStatus;
import com.easybi.server.dto.AuthResult;
import com.easybi.server.dto.AuthSessionResponse;
import com.easybi.server.dto.ChangePasswordRequest;
import com.easybi.server.entity.BiExportTask;
import com.easybi.server.entity.BiRole;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiExportTaskMapper;
import com.easybi.server.mapper.BiRoleMapper;
import com.easybi.server.mapper.BiUserMapper;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.JwtTokenProvider;
import com.easybi.server.security.SeedCredentials;
import com.easybi.server.security.ActiveAccessTokenService;
import com.easybi.server.security.AuthCookieService;
import com.easybi.server.security.LiveSessionAuthorityService;
import com.easybi.server.security.RolePermissionResolver;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.jsonwebtoken.impl.DefaultClaims;
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    AuthenticationManager authenticationManager;
    @Mock
    JwtTokenProvider jwtTokenProvider;
    @Mock
    BiUserMapper userMapper;
    @Mock
    BiRoleMapper roleMapper;
    @Mock
    RolePermissionResolver permissionResolver;
    @Mock
    RefreshTokenService refreshTokenService;
        @Mock
    Environment environment;
    @Mock
    LoginRateLimiter loginRateLimiter;
    @Mock
    LiveSessionAuthorityService liveSessionAuthorityService;
    @Mock
    AuthCookieService authCookieService;
    @Mock
    SessionTokenIssuer sessionTokenIssuer;
    @Mock
    ActiveAccessTokenService activeAccessTokenService;
    @Mock
    com.easybi.server.service.query.QueryCacheInvalidator queryCacheInvalidator;

    private AuthService authService;
    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
    private final JwtProperties jwtProperties = new JwtProperties("test-secret-min-32-chars-long!", 15, 7);

    @BeforeAll
    static void initMybatisPlusEntityCache() {
        var cfg = new MybatisConfiguration();
        var assistant = new MapperBuilderAssistant(cfg, "");
        TableInfoHelper.initTableInfo(assistant, BiUser.class);
    }

    @BeforeEach
    void setUp() {
        authService = new AuthService(
                authenticationManager,
                jwtTokenProvider,
                jwtProperties,
                userMapper,
                roleMapper,
                permissionResolver,
                refreshTokenService,
                environment,
                passwordEncoder,
                loginRateLimiter,
                liveSessionAuthorityService,
                authCookieService,
                sessionTokenIssuer,
                activeAccessTokenService,
                queryCacheInvalidator);
    }

    @Test
    void changePassword_rejectsIncorrectCurrentPassword() {
        authAsUser("user-1", "alice");
        BiUser user = userWithHash(passwordEncoder.encode("OldPass1!"));
        when(userMapper.selectById("user-1")).thenReturn(user);

        BizException ex = assertThrows(BizException.class, () -> authService.changePassword(
                new ChangePasswordRequest("WrongPass1!", "NewPass123!")));
        assertEquals(400, ex.getCode());
    }

    @Test
    void changePassword_rejectsKnownSeedPasswordAsNew() {
        authAsUser("user-1", "alice");
        String currentHash = passwordEncoder.encode("OldPass1!");
        BiUser user = userWithHash(currentHash);
        when(userMapper.selectById("user-1")).thenReturn(user);

        BizException ex = assertThrows(BizException.class, () -> authService.changePassword(
                new ChangePasswordRequest("OldPass1!", "admin123")));
        assertEquals(400, ex.getCode());
    }

    @Test
    void changePassword_success_revokesTokensAndReissuesSession() {
        authAsUser("user-1", "alice");
        String currentHash = passwordEncoder.encode("OldPass1!");
        BiUser user = userWithHash(currentHash);
        when(userMapper.selectById("user-1")).thenReturn(user);
        AuthResult issued = sampleAuthResult();
        when(sessionTokenIssuer.issue(any(), any())).thenReturn(issued);

        AuthResult result = authService.changePassword(
                new ChangePasswordRequest("OldPass1!", "NewPass123!"));

        assertEquals(issued, result);
        verify(userMapper).updateById(user);
        verify(refreshTokenService).revokeAllForUser("user-1");
        verify(activeAccessTokenService).invalidateUser("user-1");
    }

    @Test
    void refresh_rejectsInvalidTokenType() {
        when(jwtTokenProvider.parseClaims("bad-token")).thenReturn(new DefaultClaims(Map.of(
                "type", "access",
                "uid", "user-1",
                "jti", "jti-1")));

        BizException ex = assertThrows(BizException.class, () -> authService.refresh("bad-token", "127.0.0.1"));
        assertEquals(401, ex.getCode());
    }

    @Test
    void refresh_allowsSeedPasswordUser() {
        when(jwtTokenProvider.parseClaims("refresh-token")).thenReturn(new DefaultClaims(Map.of(
                "type", "refresh",
                "uid", "user-1",
                "jti", "jti-1")));
        BiUser user = userWithHash(SeedCredentials.ADMIN_HASH);
        user.setStatus("active");
        when(userMapper.selectById("user-1")).thenReturn(user);
        when(refreshTokenService.revokeIfActive("jti-1", "user-1")).thenReturn(true);
        EasyBiUserDetails details = new EasyBiUserDetails(
                "user-1", user.getUsername(), "",
                List.of("admin"), List.of("role-admin"),
                List.of("dashboard:view"),
                true, null, true);
        when(liveSessionAuthorityService.resolveAuthenticationDetails("user-1")).thenReturn(details);
        when(sessionTokenIssuer.issue(any(), any())).thenReturn(sampleAuthResult());

        AuthResult result = authService.refresh("refresh-token", "127.0.0.1");

        assertEquals(sampleAuthResult(), result);
        verify(sessionTokenIssuer).issue(any(), eq(user));
    }

    @Test
    void refresh_reusedToken_revokesAllForUser() {
        when(jwtTokenProvider.parseClaims("refresh-token")).thenReturn(new DefaultClaims(Map.of(
                "type", "refresh",
                "uid", "user-1",
                "jti", "jti-1")));
        BiUser user = userWithHash(passwordEncoder.encode("SecurePass1!"));
        user.setStatus("active");
        when(userMapper.selectById("user-1")).thenReturn(user);
        when(refreshTokenService.revokeIfActive("jti-1", "user-1")).thenReturn(false);

        BizException ex = assertThrows(BizException.class, () -> authService.refresh("refresh-token", "127.0.0.1"));
        assertEquals(401, ex.getCode());
        verify(refreshTokenService).requireActive("jti-1", "user-1");
        verify(refreshTokenService).revokeAllForUser("user-1");
        verify(activeAccessTokenService).invalidateUser("user-1");
        verify(loginRateLimiter).checkRefreshAllowed("127.0.0.1");
        verify(sessionTokenIssuer, never()).issue(any(), any());
    }

    @Test
    void refresh_success_rotatesRefreshToken() {
        when(jwtTokenProvider.parseClaims("refresh-token")).thenReturn(new DefaultClaims(Map.of(
                "type", "refresh",
                "uid", "user-1",
                "jti", "jti-1")));
        BiUser user = userWithHash(passwordEncoder.encode("SecurePass1!"));
        user.setStatus("active");
        when(userMapper.selectById("user-1")).thenReturn(user);
        when(refreshTokenService.revokeIfActive("jti-1", "user-1")).thenReturn(true);
        EasyBiUserDetails details = new EasyBiUserDetails(
                "user-1", user.getUsername(), "",
                List.of("admin"), List.of("role-admin"),
                List.of("dashboard:view"),
                true, null, true);
        when(liveSessionAuthorityService.resolveAuthenticationDetails("user-1")).thenReturn(details);
        AuthResult issued = sampleAuthResult();
        when(sessionTokenIssuer.issue(any(), eq(user))).thenReturn(issued);

        AuthResult result = authService.refresh("refresh-token", "127.0.0.1");

        assertEquals(issued, result);
        verify(refreshTokenService).requireActive("jti-1", "user-1");
        verify(loginRateLimiter).checkRefreshAllowed("127.0.0.1");
    }

    @Test
    void login_blocksSeedPasswordInProdProfile() {
        when(environment.acceptsProfiles(Profiles.of("prod"))).thenReturn(true);
        EasyBiUserDetails details = new EasyBiUserDetails(
                "user-1", "admin", "",
                List.of("admin"), List.of("role-admin"),
                List.of("dashboard:manage"),
                true, null, true);
        BiUser user = userWithHash(SeedCredentials.ADMIN_HASH);
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenReturn(new UsernamePasswordAuthenticationToken(details, null, details.getAuthorities()));
        when(userMapper.selectById("user-1")).thenReturn(user);

        BizException ex = assertThrows(BizException.class,
                () -> authService.login(new com.easybi.server.dto.LoginRequest("admin", "admin123"), "127.0.0.1"));
        assertEquals(403, ex.getCode());
        verify(sessionTokenIssuer, never()).issue(any(), any());
    }

    private void authAsUser(String userId, String username) {
        EasyBiUserDetails details = new EasyBiUserDetails(
                userId, username, "",
                List.of("viewer"), List.of("role-viewer"),
                List.of("dashboard:view"),
                true, null, false);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(details, null, details.getAuthorities()));
    }

    private BiUser userWithHash(String hash) {
        BiUser user = new BiUser();
        user.setId("user-1");
        user.setUsername("alice");
        user.setPasswordHash(hash);
        user.setStatus("active");
        return user;
    }

    private BiRole role(String name) {
        BiRole role = new BiRole();
        role.setId("role-1");
        role.setName(name);
        return role;
    }

    private AuthResult sampleAuthResult() {
        return new AuthResult(
                new AuthSessionResponse("Bearer", 900L, "alice", "Alice",
                List.of("viewer"), List.of("dashboard:view"), false, List.of()),
                "access", "refresh");
    }
}
